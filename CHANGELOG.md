# Changelog

Perubahan penting pada dokumen dan produk dicatat di sini. Entri terbaru diletakkan paling atas.

## [Unreleased]

## [1.4.0] - 2026-12-11

### Fitur Baru

- **Pembayaran denda Midtrans Sandbox (#113, #114)**: checkout denda lewat Midtrans Snap, pengecekan status resmi saat kembali dari halaman pembayaran, riwayat transaksi per tagihan (metode/alasan gagal/rekonsiliasi), serta pembukaan checkout di browser sesi. Aturan Firestore membatasi baca `payment_transactions` ke pemilik dan Aslab, dan index transaksi menunggu ditambahkan untuk penyapu worker.

### Perbaikan & Penyempurnaan

- **QR presensi 15 menit (#117)**: masa berlaku QR presensi diperpanjang menjadi 15 menit.
- **Daftar tagihan Praktikan (#115)**: urutan daftar tagihan diperbaiki berdasarkan `createdAt`.
- **Perapian UI (#116, #118, #120)**: perbaikan tabel distribusi absensi pada rekap absen, perbaikan UI beberapa fitur Aslab, serta perbaikan bug UI pada denda praktikan.

### Dokumentasi

- **Sinkronisasi dokumentasi (#119)**: penyesuaian dokumentasi laporan/API/fitur dengan state aplikasi per 4 Desember.

## [1.3.0] - 2026-12-02

### Fitur Baru

- **Siklus sesi lengkap (#103)**: status sesi `terlewat`, absen berlaku sampai jam selesai sesi, geser sesi, pembuatan sesi pengganti, pembatalan sesi wajib beralasan melalui worker, pola jadwal mingguan untuk Aslab, serta indikator sesi terlewat di bagian *Perlu perhatian* Aslab.
- **Registrasi, penempatan, dan undangan Asprak (#106)**: registrasi kelas kuliah dan angkatan pada profil Praktikan, alur penempatan menunggu dan penempatan per angkatan oleh Aslab, undangan banyak Asprak sekaligus lewat email, serta jenis notifikasi baru dan tujuan halaman untuk Asprak/Aslab.
- **Presensi manual, koreksi, dan batas izin (#107)**: absen manual, batal/koreksi absen, dan izin manual dari roster Asprak; pembatalan dan pengajuan ulang izin oleh Praktikan, status izin kedaluwarsa, serta batas keputusan Asprak 1×24 jam. Jalur absen dan denda klien dipindahkan sepenuhnya ke worker.
- **Kelas pemilik lab & roster (#100, #101, #102)**: pemindahan toleransi keterlambatan (berdasarkan jam jadwal atau jam dibuka) serta kepemilikan lab dan roster ke entitas kelas, lengkap dengan skrip migrasi data kelas.
- **Dot notifikasi (#94)**: titik merah pada pintasan **Izin**, **Riwayat/Presensi**, dan **Denda** praktikan mengikuti notifikasi belum dibaca dari `NotificationInboxProvider`; **Periksa Izin** Asprak menyala saat ada pengajuan `pending`. Helper domain `hasUnreadNotification` dan komponen `NotificationDot` ditambahkan beserta tesnya. Tidak ada listener Firestore baru.
- **Pintasan izin (#93)**: tombol **Periksa Izin** di rekap presensi Asprak dan **Pengajuan Izin** di rekap presensi praktikan; halaman izin praktikan kini punya judul dan deskripsi.
- **Dashboard Aslab (#85)**: ringkasan organisasi (lab, praktikan, asprak per mata kuliah), indikator anomali, jadwal per laboratorium, grafik presensi dengan grouping dan drill-down, serta keadaan loading/kosong/gagal. Rekap presensi diambil lewat endpoint server karena rules melarang Aslab membaca `attendance` langsung.
- **Aksi tanpa Cloud Functions**: `httpsCallable` dihapus dari aplikasi. `callServerAction<T>(path, body)` mengirim Firebase ID token ke worker Node untuk `openSession`, QR/check-in, rekap lab, penempatan lab, checkout denda, dan analitik Aslab. `README` kini mendaftarkan endpoint dan menjelaskan env worker; tidak ada perubahan `firestore.rules` atau `firestore.indexes.json`.
- **Backend notifikasi (Node.js)**: semua trigger push, penulisan inbox, antrean `push_delivery`, retry, dan receipt pindah ke worker [`ppk-notification-server`](https://github.com/muhffikkri/ppk-notification-server) lewat Expo Push Service (tanpa FCM SDK). Helper `functions/pushEvents.cjs` beserta tesnya dihapus karena tidak dipakai lagi.

### Perbaikan & Penyempurnaan

- **Aturan keamanan & izin (#97, #98, #99)**: pembatasan akses kelas dan pengelolaan hanya untuk Aslab, penerbitan/pembebasan denda, izin yang ditolak bersifat final, serta validasi kelas kuliah dan angkatan di `firestore.rules`.
- **Status sesi & beranda Aslab (#111, #112)**: label sesi dibatalkan/terlewat di detail sesi Praktikan, tombol **Pola jadwal** di Jadwal Aslab, entri perhatian sesi membuka detail sesi terkait untuk dibuatkan pengganti, serta penghapusan kotak ringkasan berlebih di Presensi Aslab.
- **Konsistensi UI & performa (#110)**: pembatasan listener sesi ke satu semester, listener absen ke sesi yang pernah dibuka, dan riwayat pembayaran ke 50 transaksi terbaru; penyeragaman komponen beranda, jadwal, presensi, dan auth lintas peran; serta pesan galat server spesifik per status HTTP.
- **UX feedback & empty/error state**: banner feedback otomatis hilang setelah 6 detik atau saat tab/screen berubah, `ErrorState` menjadi blok full-page dengan hint dan retry, serta empty state beranda praktikan kini punya CTA jadwal.
- **Konsistensi style UI**: primitif `Stack` untuk gap/direction, style dinamis QR/geofence dihitung di luar JSX, guard ESLint `no-inline-styles` + `no-restricted-syntax`, serta dokumentasi aturan inline style di `design.md` dan `docs/README.md`.

### Dokumentasi & Seed

- **Dokumentasi arsitektur, API, dan pengujian**: penambahan dokumentasi arsitektur sistem, rincian fitur dan API sesuai state terkini, skenario pengujian per peran berdasarkan data seed, serta pembaruan `design.md` dan `README.md`.
- **Data seed uji**: penambahan data uji tiga kelas Struktur Data untuk seluruh alur peran.

## [1.2.0] - 2026-11-11

### Implementasi Sprint 2 — Data Dinamis dengan Firebase

- **Autentikasi (SRS R1)**: `LoginScreen` dan `RegisterScreen` di `src/features/auth/` dengan email/password dan Google Authentication. Role: `student`, `assistant` (admin hanya via `.env`).
- **Account Linking (Email + Google)**: Satu email mengakses user yang sama dengan role yang sama, terlepas dari metode login. Firebase auto-link account saat "One account per email" aktif. Error `auth/credential-already-in-use` ditangani dengan pesan yang jelas.
- **Auth Gate (SRS R1, R8)**: `App.tsx` dan `src/app/AppNavigator.tsx` — pengguna yang belum login diarahkan ke halaman Landing → Login/Register; tidak ada akses data praktikum tanpa login.
- **Google Auth (SRS R1)**: `loginWithGoogle()` di `AuthContext.tsx` menggunakan `GoogleAuthProvider` + `signInWithPopup`; tombol "Masuk dengan Akun Google" di LandingScreen dan LoginScreen.
- **Role Selection**: Setelah Google login pertama kali (belum ada profil Firestore), user diarahkan ke `RoleSelectionScreen` untuk memilih Praktikan atau Asisten. Admin hanya dapat dibuat melalui `EXPO_PUBLIC_ADMIN_EMAIL` di `.env`.
- **CRUD Asisten (SRS R2)**: `AssistantClassListScreen`, `AssistantClassFormScreen`, `AssistantSessionFormScreen` di `src/features/assistant/` — CRUD kelas, peserta, dan sesi di Firestore.
- **Firestore Service**: `src/services/firestore/assistantService.ts`, `studentService.ts`, `leaveService.ts` — CRUD + real-time `onSnapshot`.
- **Security Rules**: `firestore.rules` — pembatasan akses per role, ID deterministik presensi `{sessionId}_{studentId}`, pencegahan presensi ganda, validasi status izin.
- **Seeder**: `scripts/seed-firestore.ts` — generate data dummy (5 user, 3 kelas, 4 sesi) ke Firestore.
- **Role Admin**: Admin hanya dapat dibuat melalui `EXPO_PUBLIC_ADMIN_EMAIL` di `.env`; tidak dapat didaftarkan melalui layar Register.
- **Pembersihan**: Dihapus 20 file komponen lama yang tidak digunakan (themed-text, themed-view, app-tabs, animated-icon, dll.) dan 2 file state kosong.

### Dokumentasi & Persiapan Tahap 0 Sprint 2

- Menambahkan [`docs/sprint-2-prd.md`](docs/sprint-2-prd.md) berisi ruang lingkup ketat berbasis SRS Sprint 2, 8 kebutuhan fungsional, kondisi wajib, batas anti-scope-creep, dan 2 skenario demo akhir.
- Menambahkan [`docs/sprint-2-firebase-and-ai.md`](docs/sprint-2-firebase-and-ai.md) berisi setup Firebase Expo, skema Cloud Firestore, `firestore.rules`, indeks, dan adapter API model AI pengajar.
- Menambahkan [`docs/sprint-2-shared-contract.md`](docs/sprint-2-shared-contract.md) berisi kontrak bersama route, tipe domain TypeScript, validasi, dan ViewModel hooks Sprint 2.
- Menambahkan [`docs/sprint-2-work-split.md`](docs/sprint-2-work-split.md) berisi pembagian kerja 4 developer paralel, tabel pemetaan SRS per developer, matriks kepemilikan file, dan strategi penggabungan PM/Lead Developer.
- Memperbarui [`docs/README.md`](docs/README.md) untuk menambahkan peta dokumen Sprint 2.
- Menyiapkan Tahap 0 PM/Lead Developer: memasang `firebase` & `@react-native-async-storage/async-storage`, menambahkan `.env.example`, `firestore.rules`, `firestore.indexes.json`, serta memperluas kontrak tipe di `src/domain/types.ts` dan route di `src/app/navigation.ts`.

### Fitur Baru

- **Kalender interaktif (CalendarScreen)**: grid hari × jam (07:00–18:00) dengan event cards absolut, bottom sheet drawer detail sesi, view mode switcher (Hari/Minggu/Agenda), navigasi minggu dengan label tanggal dan badge peran.
- **HomeScreen: radio button hari**: tombol Senin–Sabtu di bar bawah kini perilakutama radio button—setak diklik menyimpan hari aktif di state dan menampilkan tampilan `tanggal` di beranda; kalender penuh hanya bisa dibuka lewat halaman Jadwal.
- **ProfileScreen fix**: menyelesaikan error runtime "Text strings must be rendered within a <Text> component" dengan membungkus teks glyph di `<Text>`.
- **Setup lint & CI**: aturan ESLint `react-native/no-raw-text` baru, serta GitHub Actions workflow (`lint.yml`) yang menjalankan `eslint src/` + `tsc --noEmit` pada setiap pull request ke `main`.

### [1.1.0] - 2026-10-21

(Membuat turun dari entri sebelumnya)

- Menambahkan `expo-dev-client` dan profil `development` di `eas.json` (development client, APK internal, channel `development`, iOS simulator).
- Menambahkan `android.package` `com.muhffikkris.ppkmobile` agar build Android bisa berjalan di EAS.
- Menambahkan workflow `build-development.yml` (tag `dev-*`) dan `build-production.yml` (tag `v*`); OTA preview sekarang dipicu tag `preview-*`.

## [1.1.0] - 2026-10-21

### Alur asisten

- Menambahkan layar `AssistantSchedule`, `AssistantSessionDetail`, dan `AssistantAttendanceRoster` di `src/features/assistant/` memakai `useAssistantSessionsViewModel` dan komponen `src/shared/ui/`.
- Jadwal dikelompokkan per status; detail sesi hanya menawarkan aksi yang valid (Buka untuk terjadwal, Tutup untuk terbuka, tanpa aksi untuk tertutup) beserta petunjuk status.
- Menampilkan feedback “Sesi dibuka/ditutup pukul …” setelah aksi, serta rekap praktikan hadir terurut waktu dengan keadaan kosong.
- Layar belum disambungkan ke navigator; penyambungan route dilakukan oleh Orang 1 melalui ekspor `src/features/assistant`.

### Placeholder alur praktikum

- Menghubungkan jadwal, detail, riwayat praktikan, dan rekap asisten melalui placeholder navigasi yang jelas.
- Meneruskan `sessionId` dari detail ke rekap asisten dan menyediakan tombol kembali pada seluruh placeholder.
- Menempatkan placeholder di `src/app/placeholders/` agar dapat diganti layar milik Orang 2/3 tanpa mengubah kontrak route.

### Navigasi mode demo

- Menambahkan pemilihan mode Praktikan/Asisten dan native stack bertipe sesuai `RootStackParamList`.
- Menampilkan role aktif sebagai mode demo pada header, menyediakan kembali/ganti mode, dan mereset riwayat navigasi role dengan kembali ke pemilihan mode.
- Memindahkan kerangka aplikasi ke `src/app/` dengan placeholder sementara untuk layar fitur serta provider safe area.

### Domain dan state

- Menambahkan tipe domain, aturan sesi/presensi, fixture terpisah per role, serta provider `AssistantDemoProvider` dan `StudentDemoProvider` berbasis Context + `useReducer`.
- Menambahkan `npm run verify:contracts` untuk memverifikasi aturan domain dan fixture terhadap kontrak bersama.

### Fondasi UI bersama

- Menambahkan layout scroll responsif dengan safe area, header, tombol, badge status berlabel, dan keadaan kosong di `src/shared/ui/`.
- Menyatukan warna UI serta menyediakan feedback tekan, status tombol nonaktif, dan label aksesibel tanpa aturan bisnis sesi/presensi.

### Setup aplikasi

- Menambahkan aplikasi Expo SDK 58 (React Native + TypeScript) di root repo dari template `blank-typescript`.
- Menambahkan React Navigation native stack sebagai kerangka navigasi; layar `RoleSelect` masih placeholder sampai Orang 1 memasang `RootStackParamList`.
- Menambahkan `expo-mcp` (dev) dan koneksi MCP Expo remote di `opencode.json` untuk alur pengembangan dengan agent.
- Menambahkan skill proyek di `.opencode/skills/`: `caveman`, `ponytail`, dan `rtk-tdd`.
- Menambahkan ESLint (`eslint-config-expo`) + Prettier dengan script `lint`, `lint:fix`, `format`, `format:check`, dan `typecheck`.
- Menambahkan CI GitHub Actions (`.github/workflows/ci.yml`) yang menjalankan typecheck, lint, dan format check pada push/PR.
- Mengonfigurasi EAS Update (`expo-updates`, `updates.url`, `runtimeVersion` appVersion) dan workflow `.eas/workflows/deploy-preview.yml` untuk publish update otomatis ke branch `preview` saat tag `v*` dipush, bukan pada setiap push.

### Dokumentasi

- Menambahkan PRD Sprint 1 dengan checklist fitur, acceptance criteria, skenario demo, dan batas lingkup.
- Menambahkan rancangan skema Supabase untuk integrasi mendatang; belum ada koneksi/backend pada Sprint 1.
- Menambahkan panduan desain, system spec, peta dokumen, dan aturan source of truth untuk AI coding agents.
- Menetapkan rekomendasi MVVM ringan berbasis custom hook dengan struktur folder per fitur.
- Menambahkan pembagian pekerjaan Sprint 1 untuk empat orang.
- Menambahkan satu file kontrak bersama sebagai sumber tunggal nama route, tipe, field, kondisi, dan aksi.
- Mengisi kontrak bersama dengan usulan route, tipe domain, kondisi sesi/presensi, fixture terpisah per role, dan ViewModel hook untuk ditinjau pemilik produk.