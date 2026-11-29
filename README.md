# PPK Mobile

Aplikasi mobile praktikum: jadwal sesi, buka/tutup sesi, presensi, rekap kehadiran, dan dashboard organisasi untuk peran Praktikan, Asisten (Asprak), Aslab, dan Admin. Dibangun dengan React Native + Expo SDK 58 (TypeScript) dan Cloud Firestore (Firebase) untuk data real-time dan autentikasi. Aksi yang menulis data dijalankan worker Node [`ppk-notification-server`](https://github.com/muhffikkri/ppk-notification-server), bukan Cloud Functions.

## Fitur Utama

- **Autentikasi**: Login/Register dengan email & password, serta **Google Authentication** (login sekali klik).
- **Account Linking**: Satu email mengakses user yang sama dengan role yang sama, terlepas dari metode login (email atau Google).
- **Role**: Praktikan, Asisten praktikum, dan Admin — tiap role memiliki akses dan tampilan yang berbeda. Admin hanya dapat dibuat melalui `EXPO_PUBLIC_ADMIN_EMAIL` di `.env`.
- **CRUD Admin/Asisten**: Kelola kelas, peserta, dan sesi praktikum.
- **Presensi Real-Time**: Praktikan check-in saat sesi `open`, data tersimpan ke Firestore secara real-time.
- **Pengajuan Izin**: Praktikan ajukan izin dengan klasifikasi AI pendukung; Asisten meninjau dan memberikan keputusan Terima/Tolak.
- **Dashboard Aslab (Sprint 3)**: ringkasan lab, praktikan, dan asprak per mata kuliah, indikator anomali, jadwal yang dikelompokkan per laboratorium, serta grafik presensi dengan pengelompokan dan drill-down.
- **Pintasan & penanda notifikasi**: akses izin langsung dari rekap presensi Asprak/Praktikan, dengan titik pada ikon **Periksa Izin**, **Riwayat**, **Izin**, dan **Denda** saat ada yang perlu ditindaklanjuti.
- **Persisten**: Sesi login dan data tersimpan, tetap tersedia setelah aplikasi ditutup dan dibuka kembali.

## Menjalankan (Development)

```bash
# Install dependencies
npm install

# Pastikan Firebase sudah dikonfigurasi
# Salin .env.example menjadi .env dan isi EXPO_PUBLIC_FIREBASE_*

# Jalankan Expo dev server (bisa dipakai dengan Expo Go)
npm start          # atau npx expo start

# Android (development build)
npm run android    # atau npx expo run:android

# iOS (butuh macOS)
npm run ios        # atau npx expo run:ios
```

> **Catatan**: Expo Go menyertakan Firebase JS SDK secara bawaan, jadi aplikasi bisa berjalan langsung dengan Expo Go tanpa development build, asalkan konfigurasi `.env` sudah benar.

## Script

| Script                    | Kegunaan                                        |
| ------------------------- | ----------------------------------------------- |
| `npm start`               | Menjalankan Expo dev server                     |
| `npm run android`         | Menjalankan di Android (development build)      |
| `npm run ios`             | Menjalankan di iOS (butuh macOS)                |
| `npm run web`             | Menjalankan di browser                          |
| `npm run lint`            | ESLint (`eslint-config-expo`)                   |
| `npm run lint:fix`        | ESLint dengan auto-fix                          |
| `npm run format`          | Prettier menulis ulang file                     |
| `npm run format:check`    | Cek format tanpa mengubah file                  |
| `npm run typecheck`       | `tsc --noEmit`                                  |
| `npm test`                | Tes domain, aturan, dan kontrak (`node:test` via `tsx`) |
| `npm run check:ui`        | Cek token UI dan aturan inline style            |
| `npm run verify:contracts`| Assertion domain dan fixture Sprint 1           |
| `npm run test:rules`      | Tes aturan Firestore di emulator (butuh Java)   |
| `npm run seed`            | (opsional) Jalankan seeder dummy data ke Firestore |

## Struktur Repo

```text
App.tsx                 entry point + auth gate + navigator
src/app/                navigator & screens (Home, Calendar, Profile, dll.)
src/app/navigation.ts   tipe route (AuthStackParamList, RootStackParamList)
src/domain/             tipe domain & aturan sesi/presensi/auth
src/features/           fitur per modul (assistant, auth, leave, student)
src/features/auth/      LandingScreen, LoginScreen, RegisterScreen, RoleSelectionScreen
src/features/assistant/ AssistantClassList, ClassForm, SessionForm, dll.
src/features/leave/     StudentLeaveRequestForm, StudentLeaveList, AssistantLeaveReviewList
src/features/student/   StudentSchedule, SessionDetail, AttendanceHistory, dll.
src/state/              provider Context (AuthContext, AssistantSessionsContext, dll.)
src/services/firestore/ assistantService, studentService, leaveService
src/services/ai/        leaveClassifier (API model AI pengajar)
src/shared/ui/          komponen UI bersama (Banner, Button, Card, dll.)
src/theme/tokens.ts     design token (warna, spacing, radius, typografi)
scripts/seed-firestore.ts seeder data dummy ke Firestore
docs/                   PRD, kontrak bersama, skema database
spec/                   system spec
```

## Alur Autentikasi

1. **LandingScreen** — halaman pertama kali, tersedia tombol Login Email, Login Google, dan Register.
2. **LoginScreen** — login dengan email & password atau tombol "Masuk dengan Akun Google".
3. **RegisterScreen** — daftar baru sebagai Praktikan atau Asisten (Admin hanya via `.env`).
4. **RoleSelectionScreen** — setelah login Google pertama kali (belum ada profil Firestore), user memilih peran Praktikan atau Asisten.
5. **Auth Gate** — pengguna yang belum login tidak dapat mengakses data praktikum.

## CI

`.github/workflows/ci.yml` menjalankan `npm ci`, typecheck, lint, `check:ui`, dan format check pada setiap push ke `main` dan pull request.

## Build dan deploy via tag

Semua build berjalan di EAS (cloud), jadi tidak perlu Android SDK/emulator di mesin lokal. Workflow dipicu oleh tag:

| Tag | Workflow | Hasil |
| --- | --- | --- |
| `dev-*` | `.eas/workflows/build-development.yml` | APK development client (profil `development`, channel `development`) |
| `v*` | `.eas/workflows/build-production.yml` | AAB production (profil `production`, channel `production`) |
| `preview-*` | `.eas/workflows/deploy-preview.yml` | OTA update ke branch `preview` |

```bash
# development build (APK, bisa langsung di-install)
git tag dev-1.2.0
git push origin dev-1.2.0

# production build (AAB untuk Play Store)
git tag v1.2.0
git push origin v1.2.0

# OTA preview untuk build channel preview
git tag preview-1.2.0
git push origin preview-1.2.0
```

Prasyarat sekali setup:

1. Repo GitHub terhubung ke project EAS `@muhffikkris-team/ppk-mobile` (Expo dashboard → project settings → GitHub).
2. Untuk menerima OTA, build dengan channel yang sesuai harus terpasang. Contoh build preview: `npx eas-cli build --profile development`.

Menjalankan workflow secara manual dan memasang hasil build:

```bash
npx eas-cli workflow:run .eas/workflows/build-development.yml
npx eas-cli build:run --platform android --profile development
npx eas-cli update:list --branch preview
```

Update hanya diterima build yang `runtimeVersion` dan channel-nya cocok. Perubahan native butuh build baru; perubahan JavaScript/asset cukup OTA. Build production tidak otomatis publish OTA production; jalankan `npx eas-cli update --branch production --environment production` bila perlu.

## Firebase, worker, dan Maps

Presensi wajib memindai QR berputar (token HMAC `{sessionId}.{slot 30 detik}.{signature}`) yang dibuat worker lewat `POST /issueAttendanceQr`. `POST /submitQrCheckIn` memverifikasi token, jendela sesi, kepesertaan, izin, dan geofence di server; klien tidak bisa menulis dokumen `attendance` langsung. Perubahan aturan baru berlaku setelah di-deploy:

```bash
firebase deploy --only firestore:rules --project project-praktikum-sprint
```

Folder `functions/` masih berisi callable dan webhook lama, tetapi aplikasi sudah tidak memanggilnya. Semua aksi kini lewat helper `callServerAction<T>(path, body)` di `src/services/sessionServer/serverAction.ts`: satu `POST` ke worker dengan header `Authorization: Bearer <Firebase ID token>` dan body JSON. Respons sukses `{ "ok": true, "data": ... }`; kegagalan `{ "ok": false, "reason": "...", "message": "..." }`.

| Endpoint | Kegunaan |
| --- | --- |
| `POST /openSession` | Membuka sesi (jendela mulai 15 menit sebelum `startsAt`) |
| `POST /issueAttendanceQr`, `POST /submitQrCheckIn` | QR presensi dan check-in |
| `POST /getLabSessionRoster` | Rekap presensi per sesi |
| `POST /resolveStudentByEmail` | Cari praktikan untuk penempatan lab |
| `POST /importLab`, `POST /changeLabAssignment`, `POST /deleteLabSafely` | Kelola lab dan penempatan |
| `POST /createFineCheckout` | Buat transaksi denda Midtrans |
| `POST /getAslabAttendanceAnalytics`, `POST /getAslabAttendanceRoster` | Rekap presensi Aslab |
| `POST /webhooks/midtrans` | Webhook status pembayaran (dipanggil Midtrans) |

Worker menutup sesi `open` otomatis setelah `endsAt + 10 menit`; UI berhenti menyegarkan QR tepat pada `endsAt`. Isi `EXPO_PUBLIC_NOTIFICATION_SERVER_URL` di `.env` dengan base URL worker tanpa slash akhir; contoh format dan penyiapan ada di README repo worker. Karena Expo meng-inline variabel `EXPO_PUBLIC_*`, restart Metro dan pasang ulang development build setelah mengubah nilai ini. Tanpa env, aksi server mengembalikan kesalahan konfigurasi, bukan `functions/not-found`.

Sebelum deploy rules, jalankan `npm run test:rules` (butuh Java). Tes ini menyalakan Firestore + Auth emulator lalu mencoba presensi dari dalam radius, di luar radius, dan dengan jarak dipalsukan.

Push notification **tidak lagi memakai FCM SDK atau Cloud Functions**. Seluruh trigger (`session_scheduled`, `session_opened`, `schedule_changed`, `leave_decided`, `fine_issued`, `payment_success`, `payment_failed`), penulisan inbox, antrean `push_delivery`, retry, dan pengecekan receipt dijalankan worker Node.js [`ppk-notification-server`](https://github.com/muhffikkri/ppk-notification-server), begitu juga `openSession`, auto-close sesi, dan aksi pada tabel di atas. Worker membaca `EXPO_PUSH_ACCESS_TOKEN`, `ATTENDANCE_QR_SECRET`, dan `MIDTRANS_SERVER_KEY` dari `.env`-nya sendiri; jangan memakai `firebase functions:secrets:set` untuk secret-secret ini. Endpoint baru aktif hanya setelah worker di-deploy/di-restart. Nilai secret tidak boleh disimpan di repo.

### Inbox notifikasi

Setiap push juga disimpan ke `users/{uid}/notifications/{id}` dan tampil di layar **Notifikasi** (badge di lonceng topbar). Aplikasi hanya membaca dan menandai sudah dibaca; dokumen inbox **hanya boleh ditulis server** (Admin SDK).

| Kejadian | Penerima | Diketuk membuka |
|---|---|---|
| Sesi baru dibuat (`session_scheduled`) | Peserta sesi | Detail sesi |
| Sesi dibuka (`session_opened`) | Peserta sesi | Halaman presensi |
| Jam/lab sesi berubah (`schedule_changed`) | Peserta sesi | Detail sesi |
| Izin disetujui/ditolak (`leave_decided`) | Praktikan pengaju | Daftar izin |
| Denda diterbitkan (`fine_issued`) | Pemilik denda | Detail denda |
| Pembayaran berhasil/gagal (`payment_success`, `payment_failed`) | Pemilik denda | Detail denda |

Worker memakai `src/pushEvents.js` di reponya sendiri sebagai satu-satunya sumber pembentuk event, inbox, dan pesan. Aturan buka/tutup sesi ada di `src/sessionActions.js`, aksi aplikasi di `src/backendActions.js`, dan rekap Aslab di `src/aslabAnalyticsRules.js` pada repo yang sama. Antrean `push_delivery` memakai ID deterministik, diproses ulang untuk retry dan receipt; TTL `expireAt` diset 7 hari setelah kejadian.

Aplikasi memakai satu `NotificationInboxProvider` untuk badge lonceng sekaligus titik pada pintasan beranda. Titik **Periksa Izin** Asprak berasal dari pengajuan berstatus `pending` (`LeaveProvider`); titik **Riwayat**, **Izin**, dan **Denda** praktikan berasal dari notifikasi belum dibaca sesuai jenisnya, sehingga tidak ada listener Firestore tambahan. Detail penyiapan ada di README repo worker.

Sesi yang dibuat sebelum ada pilihan lab belum punya `labId`, sehingga praktikan tidak bisa presensi. Buka sesi tersebut di aplikasi asisten, pilih lab, lalu simpan. Seeder sudah membuat data `labs` dan mengisi `labId` di setiap sesi; ubah koordinat lab lewat aplikasi asisten bila ingin mencoba presensi dari lokasi lain.

API key Google Maps di `app.json` ikut ter-commit. Batasi key tersebut di Google Cloud Console → APIs & Services → Credentials: *Application restrictions* = Android apps (package `com.muhffikkris.ppkmobile` + SHA-1 sertifikat build), *API restrictions* = Maps SDK for Android.

## Seeder Data Dummy (Opsional)

Seeder mengisi Firestore dengan data demo (user, kelas, lab, sesi) memakai Firebase Admin SDK, sehingga tidak terhalang Firestore rules.

1. Firebase Console → Project settings → Service accounts → **Generate new private key**. Simpan sebagai `service-account.json` di root repo (sudah di-gitignore) atau di luar repo. Jangan dibagikan atau di-commit.
2. Isi `.env` (lihat `.env.example`):
   - `GOOGLE_APPLICATION_CREDENTIALS=./service-account.json`
   - `SEED_DEMO_PASSWORD=...` (opsional) agar akun demo juga dibuat di Firebase Auth dan bisa dipakai login.
3. Jalankan:

```bash
npm run seed -- --dry-run   # cek data tanpa menulis
npm run seed                # tulis ke Firestore
```

Seeder menimpa dokumen demo dengan ID yang sama (`users/user-*`, `classes/class-*`, `labs/lab-*`, `sessions/session-*`), jadi aman dijalankan ulang. Data lain tidak disentuh.

Akun demo yang di-generate:

| Peran | Email |
|-------|-------|
| Praktikan | budi@kampus.ac.id |
| Praktikan | siti@kampus.ac.id |
| Praktikan | dimas@kampus.ac.id |
| Asisten | asisten.rpl@kampus.ac.id |
| Asisten | asisten.koordinator@kampus.ac.id |

> Admin dibuat manual melalui `EXPO_PUBLIC_ADMIN_EMAIL` di `.env`, tidak melalui seeder.

## Dokumentasi

- [PRD Sprint 2](docs/sprint-2-prd.md)
- [Kontrak Bersama Sprint 2](docs/sprint-2-shared-contract.md)
- [Firebase & Skema Firestore](docs/sprint-2-firebase-and-ai.md)
- [Pembagian Kerja Sprint 2](docs/sprint-2-work-split.md)
- [Peta Dokumen](docs/README.md)
- [Design & UI](design.md)
- [Spesifikasi Sistem](spec/system-spec.md)