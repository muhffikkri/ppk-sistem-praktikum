# TEMPLATE LAPORAN PENGUMPULAN TUGAS BESAR

Mata Kuliah: Pengembangan Platform Khusus (PPK)

> **Status dokumen**: Draft hidup (akan diperbarui berkala).  
> **Tanggal pembaruan terakhir**: 2026-12-01  
> **Sumber**: Disusun dari isi repository `ppk-sistem-praktikum` (kode, `README.md`, `docs/`, `spec/`, `functions/`, dan riwayat issue/PR).

| **Nama Aplikasi** | PPK Mobile (LabPresensi / Sistem Presensi Praktikum) |
|---|---|
| **Nama Kelompok** | [Isi Nama Tim / Nomor Kelompok] |
| **Kelas / Tahun Akademik** | [Isi Kelas — Gasal 2026/2027] |

## 1. Identitas Kelompok & Pembagian Beban Kerja

### 1.1 Tautan Artefak Proyek

- **Repositori GitHub/GitLab:** [https://github.com/muhffikkri/ppk-sistem-praktikum] *(sesuaikan jika repo final berbeda; pastikan riwayat commit mencerminkan kontribusi seluruh anggota)*
- **Tautan Demo / File APK:** [Isi tautan Google Drive / EAS build / APK]
- **Tautan Dokumentasi API (Postman/Swagger - Opsional):** [Isi tautan jika ada]
- **Repo Worker Node.js (Push/Server Action):** [https://github.com/muhffikkri/ppk-notification-server] *(worker backend yang digunakan aplikasi)*

### 1.2 Matriks Pembagian Tugas & Beban Kerja

**Catatan Pengisian:** Total persentase beban kerja seluruh anggota harus berjumlah 100%. Tuliskan modul atau fitur spesifik yang dikerjakan oleh masing-masing anggota secara jujur dan terukur. Pastikan selaras dengan riwayat commit GitHub/GitLab.

| **No** | **Nama Lengkap** | **NIM** | **Peran Utama** | **Rincian Tugas & Modul yang Dikerjakan** | **Beban (%)** |
|---:|---|---|---|---|---:|
| 1 | [Nama Anggota 1] | [NIM] | [Peran] | [Contoh: Auth, role, navigasi, AuthContext, profil] | [%] |
| 2 | [Nama Anggota 2] | [NIM] | [Peran] | [Contoh: Sesi asisten, QR presensi, roster, aturan sesi] | [%] |
| 3 | [Nama Anggota 3] | [NIM] | [Peran] | [Contoh: Presensi praktikan, geofence, maps, check-in] | [%] |
| 4 | [Nama Anggota 4] | [NIM] | [Peran] | [Contoh: Izin, denda, Midtrans, notifikasi, worker Node.js] | [%] |
| **Total Beban Kerja** | | | | | **100%** |

> **TODO tim**: Isi nama/NIM/peran/persentase nyata. Gunakan riwayat commit/PR/issue sebagai bukti kontribusi.

## 2. Arsitektur Sistem & Alur Kerja Per Fitur (Sprint)

### 2.1 Arsitektur Umum Sistem

Aplikasi PPK Mobile adalah aplikasi **Expo React Native (SDK 58, TypeScript)** dengan navigasi **React Navigation native-stack**. Data utama disimpan di **Firebase Cloud Firestore** dan autentikasi memakai **Firebase Auth** (email/password + Google). 

**Perubahan arsitektur penting:** fitur push notification dan beberapa aksi backend **tidak lagi memakai FCM SDK / Cloud Functions** sebagai jalur utama aplikasi. Aplikasi memanggil **worker Node.js** `ppk-notification-server` melalui helper `callServerAction<T>(path, body)` di `src/services/sessionServer/serverAction.ts`. Worker juga menangani trigger notifikasi, inbox, antrean push delivery, receipt, openSession, auto-close sesi, QR presensi, check-in, lab administration, Midtrans checkout, webhook, dan analitik Aslab.

```text
[PPK Mobile App - Expo/React Native]
        |
        |-- Firebase Auth (login/register/Google/role)
        |
        |-- Cloud Firestore (real-time data: users, sessions, classes, labs,
        |   attendance, leave_requests, fines, payment_transactions,
        |   users/{uid}/notifications, users/{uid}/push_tokens, push_delivery)
        |
        |-- Local/Device Services
        |     |- AsyncStorage/local state (cache/session UI seperlunya)
        |     |- Expo Location (GPS/geofence)
        |     |- Expo Camera (scan QR presensi)
        |     |- Expo Notifications (izin push, token Expo, tampilkan notifikasi)
        |     |- React Native Maps (peta lab)
        |
        +---> [Node.js Worker: ppk-notification-server]
                |- POST /openSession
                |- POST /issueAttendanceQr
                |- POST /submitQrCheckIn
                |- POST /getLabSessionRoster
                |- POST /resolveStudentByEmail
                |- POST /importLab
                |- POST /changeLabAssignment
                |- POST /deleteLabSafely
                |- POST /createFineCheckout
                |- POST /getAslabAttendanceAnalytics
                |- POST /getAslabAttendanceRoster
                |- POST /webhooks/midtrans (dipanggil Midtrans)
                |- Trigger Firestore -> inbox + push_delivery + Expo Push Service
                |- Auto-close sesi open setelah endsAt + 10 menit

[Expo Push Service] <-- Worker mengirim push (bukan FCM SDK langsung di app flow lama)
[Midtrans Sandbox]  <-- Checkout & webhook pembayaran denda
```

**Catatan FCM/Node.js:**
- Push notification **tidak memakai FCM SDK / Cloud Functions** untuk trigger utama. Worker Node.js membaca perubahan Firestore, menulis inbox, membuat antrean `push_delivery`, retry, cek receipt, dan mengirim lewat **Expo Push Service**.
- Folder `functions/` di repo ini masih berisi file legacy/CJS terkait QR/session/lab administration, tetapi alur aplikasi utama menggunakan endpoint worker via `callServerAction`. Ini perlu dijelaskan saat presentasi agar tidak membingungkan.

### 2.2 Rincian Fitur / Sprint

#### Fitur 1: Autentikasi, Role, dan Gate Navigasi

- **Deskripsi Sistem:** Pengguna dapat login/register dengan email-password atau Google. Setelah autentikasi, sistem membaca profil `users/{uid}` di Firestore untuk menentukan role (`student`, `assistant`, `lab_assistant`, `admin` sesuai implementasi/domain). Pengguna yang belum login tidak dapat mengakses data praktikum. Google login pertama kali dapat masuk ke alur `RoleSelection` jika profil belum ada. Role menentukan navigasi, tab, dan hak aksi.
- **Aktor:** Praktikan, Asprak, Aslab, Admin/pengelola.
- **Komponen utama:** `src/features/auth/*`, `src/state/AuthContext.tsx`, `src/app/AppNavigator.tsx`, `src/domain/types.ts`, `src/domain/asprakScope.ts`.
- **Flowchart Fitur 1:** *[Tempelkan gambar flowchart fitur autentikasi/role selection/gate navigasi di sini]*

#### Fitur 2: Manajemen Kelas, Sesi, dan Presensi Real-Time

- **Deskripsi Sistem:** Asisten mengelola kelas/sesi praktikum, membuka/menutup sesi, menampilkan QR presensi, dan melihat rekap kehadiran. Praktikan melihat jadwal sesi terkait, melakukan presensi saat sesi open. Presensi QR divalidasi server-side (token, window sesi, kepesertaan, izin, geofence). Data sesi/presensi tersinkron real-time melalui Firestore listener.
- **Aktor:** Asprak, Aslab (hak asisten), Praktikan.
- **Komponen utama:** `src/features/assistant/*`, `src/features/student/*`, `src/features/checkin/*`, `src/services/firestore/assistantService.ts`, `studentService.ts`, `attendanceQrService.ts`, `src/services/sessionServer/*`, `functions/attendanceQr.cjs`.
- **Catatan Node.js server:** QR diterbitkan dan check-in diverifikasi melalui worker (`/issueAttendanceQr`, `/submitQrCheckIn`), bukan ditulis langsung dari klien ke `attendance`.
- **Flowchart Fitur 2:** *[Tempelkan gambar flowchart buka sesi -> tampilkan QR -> scan -> validasi server/geofence -> simpan presensi]*

#### Fitur 3: Pengajuan Izin, Klasifikasi AI, dan Review Asisten

- **Deskripsi Sistem:** Praktikan mengajukan izin ketidakhadiran untuk sesi yang valid. Sistem menyimpan alasan dan hasil klasifikasi AI sebagai informasi pendukung (bukan keputusan otomatis). Asisten meninjau dan memberi keputusan approve/reject. Status izin memengaruhi rekap dan aturan denda.
- **Aktor:** Praktikan, Asprak.
- **Komponen utama:** `src/features/leave/*`, `src/services/firestore/leaveService.ts`, `src/services/ai/leaveClassifier.ts`, `firestore.rules`.
- **Flowchart Fitur 3:** *[Tempelkan gambar flowchart pengajuan izin -> AI klasifikasi pendukung -> simpan pending -> review asisten -> status akhir]*

#### Fitur 4: Geofence, Peta Lab, dan Manajemen Lab/Aslab

- **Deskripsi Sistem:** Lab memiliki koordinat dan radius presensi. Praktikan hanya dapat presensi dalam geofence yang valid. Aslab dapat mengelola master lab, kebijakan presensi (radius/toleransi), import/distribusi praktikan-asprak, dan melihat dashboard aktivitas. Peta menampilkan lab dan posisi pengguna.
- **Aktor:** Aslab, Asprak, Praktikan.
- **Komponen utama:** `src/features/labs/*`, `src/features/maps/*`, `src/features/checkin/*`, `src/domain/geofenceRules.ts`, `src/domain/labImportRules.ts`, `src/domain/labDistributionRules.ts`, `src/services/firestore/labService.ts`.
- **Flowchart Fitur 4:** *[Tempelkan gambar flowchart kelola lab/geofence dan presensi berbasis lokasi]*

#### Fitur 5: Denda, Pembayaran Midtrans, dan Riwayat Transaksi

- **Deskripsi Sistem:** Keterlambatan dapat menghasilkan tagihan denda. Praktikan melihat tagihan dan melakukan checkout Midtrans Sandbox melalui backend/worker. Status pembayaran diperbarui oleh verifikasi webhook backend, bukan oleh URL kembali aplikasi. Riwayat transaksi tetap tersedia.
- **Aktor:** Praktikan, backend worker, Midtrans.
- **Komponen utama:** `src/features/fines/*`, `src/services/firestore/fineService.ts`, `paymentService.ts`, `src/services/sessionServer/serverAction.ts` (`/createFineCheckout`), `functions/`/worker webhook.
- **Flowchart Fitur 5:** *[Tempelkan gambar flowchart tagihan -> checkout -> webhook verifikasi -> update status]*

#### Fitur 6: Push Notification, Inbox, dan Worker Node.js

- **Deskripsi Sistem:** Aplikasi mendaftarkan permission/token Expo Notifications. Worker Node.js memantau perubahan Firestore dan mengirim notifikasi untuk event seperti sesi baru dibuka, jadwal berubah, keputusan izin, denda diterbitkan, pembayaran berhasil/gagal. Worker juga menulis inbox `users/{uid}/notifications`, antrean `push_delivery`, retry, dan receipt check. Ketukan notifikasi membuka layar target yang relevan.
- **Aktor:** Praktikan, Asprak, Worker Node.js, Expo Push Service.
- **Komponen utama:** `src/features/notifications/*`, `src/features/permissions/*`, `src/services/firestore/notificationInboxService.ts`, `notificationTokenService.ts`, `src/services/notifications/pushNotificationService.ts`, repo `ppk-notification-server`.
- **Alasan Node.js menggantikan FCM/Cloud Functions:** kontrol penuh atas trigger backend, antrean, retry, receipt, inbox, dan aksi server lain dalam satu worker; menghindari ketergantungan alur utama pada FCM SDK/Cloud Functions.
- **Flowchart Fitur 6:** *[Tempelkan gambar flowchart event Firestore -> worker -> inbox/push_delivery -> Expo Push Service -> device -> deep link]*

#### Fitur 7: Dashboard Aslab, Jadwal, dan Presensi Analitik

- **Deskripsi Sistem:** Aslab melihat ringkasan lab, praktikan, status lab, jadwal, riwayat kegiatan, dan keuangan denda. Ada pengembangan analitik presensi/jadwal per lab (issue/roadmap) untuk visualisasi chart, grouping per lab, dan drill-down.
- **Aktor:** Aslab.
- **Komponen utama:** `src/features/dashboard/*`, `src/features/labs/*`, `src/services/sessionServer/aslabAnalytics.ts`, endpoint `/getAslabAttendanceAnalytics`, `/getAslabAttendanceRoster`.
- **Flowchart Fitur 7:** *[Tempelkan gambar flowchart dashboard Aslab -> filter periode -> agregasi -> chart/card per lab]*

> **TODO tim**: Tambah/kurangi fitur sesuai implementasi final. Pastikan setiap fitur punya screenshot, flowchart, dan bukti uji.

## 3. Dokumentasi API & Contoh Response Endpoint

**Catatan Pengisian:** Proyek ini menggunakan kombinasi **Firebase Auth/Firestore** dan **Node.js worker HTTP endpoints** via `callServerAction`. Di bawah ini didokumentasikan endpoint worker utama yang dipakai aplikasi. Contoh response bersifat representatif sesuai kontrak `serverAction.ts`; validasi final gunakan log/Postman/tes worker.

### 3.1 Kontrak Umum `callServerAction`

- **Method & URL:** `POST {EXPO_PUBLIC_NOTIFICATION_SERVER_URL}{path}`
- **Headers:**
  - `Content-Type: application/json`
  - `Authorization: Bearer <Firebase ID Token>`
- **Request Body:** JSON sesuai endpoint.

**Contoh Response Sukses:**
```json
{
  "ok": true,
  "data": {
    "...": "..."
  }
}
```

**Contoh Response Gagal:**
```json
{
  "ok": false,
  "reason": "forbidden",
  "message": "Akses ditolak."
}
```

**Penanganan di Aplikasi Mobile:** `serverAction.ts` melempar error untuk respons non-OK; service/feature mengubahnya menjadi `AsyncActionResult` atau banner error yang ramah pengguna.

### 3.2 Endpoint Buka Sesi

- **Method & URL:** `POST /openSession`
- **Headers:** `Authorization: Bearer <Firebase ID Token>`, `Content-Type: application/json`

**Contoh Request Body:**
```json
{
  "sessionId": "session-123"
}
```

**Contoh Response Sukses (200 OK):**
```json
{
  "ok": true,
  "data": {
    "sessionId": "session-123",
    "status": "open",
    "openedAt": "2026-12-01T08:00:00.000Z"
  }
}
```

**Contoh Response Gagal (409/400):**
```json
{
  "ok": false,
  "reason": "active_session_conflict",
  "message": "Asprak sudah memiliki sesi terbuka."
}
```

### 3.3 Endpoint Terbitkan QR Presensi

- **Method & URL:** `POST /issueAttendanceQr`
- **Headers:** `Authorization: Bearer <Firebase ID Token>`, `Content-Type: application/json`

**Contoh Request Body:**
```json
{
  "sessionId": "session-123"
}
```

**Contoh Response Sukses:**
```json
{
  "ok": true,
  "data": {
    "token": "session-123.1764576000000.<hmac>",
    "slot": 1764576000000,
    "expiresAt": "2026-12-01T08:00:30.000Z"
  }
}
```

**Catatan:** Implementasi saat ini menggunakan slot QR 30 detik (`functions/attendanceQr.cjs`). Ada issue #91 untuk usulan perubahan ke durasi 15 menit + presensi manual.

### 3.4 Endpoint Submit Check-In QR

- **Method & URL:** `POST /submitQrCheckIn`
- **Headers:** `Authorization: Bearer <Firebase ID Token>`, `Content-Type: application/json`

**Contoh Request Body:**
```json
{
  "sessionId": "session-123",
  "token": "session-123.1764576000000.<hmac>",
  "location": {
    "latitude": -6.2,
    "longitude": 106.8,
    "accuracyMeters": 12
  }
}
```

**Contoh Response Sukses:**
```json
{
  "ok": true,
  "data": {
    "attendanceId": "session-123_uid-abc",
    "checkedInAt": "2026-12-01T08:01:10.000Z",
    "distanceMeters": 24
  }
}
```

**Contoh Response Gagal:**
```json
{
  "ok": false,
  "reason": "outside_geofence",
  "message": "Anda berada di luar radius lab."
}
```

### 3.5 Endpoint Administrasi Lab / Roster / Analitik

| Endpoint | Fungsi | Catatan |
|---|---|---|
| `POST /getLabSessionRoster` | Ambil rekap presensi per sesi | Digunakan asisten untuk roster/rekap. |
| `POST /resolveStudentByEmail` | Cari praktikan untuk penempatan lab | Digunakan saat distribusi/import/assignment. |
| `POST /importLab` | Impor data lab/praktikan/asprak sesuai mode | Mendukung alur import preview/eksekusi. |
| `POST /changeLabAssignment` | Ubah penempatan praktikan/asprak/lab | Validasi kewenangan Aslab. |
| `POST /deleteLabSafely` | Hapus/nonaktifkan lab dengan aman | Mencegah penghapusan lab yang masih dipakai sesi. |
| `POST /getAslabAttendanceAnalytics` | Agregasi analitik presensi Aslab | Untuk dashboard/chart Aslab. |
| `POST /getAslabAttendanceRoster` | Roster/detail presensi Aslab | Untuk drill-down dashboard. |

**Contoh Request Body (generik):**
```json
{
  "courseId": "course-01",
  "labId": "lab-01",
  "period": "week"
}
```

> **TODO tim**: Lampirkan contoh request/response nyata dari Postman/log worker untuk endpoint di atas.

### 3.6 Endpoint Pembayaran Midtrans

- **Method & URL:** `POST /createFineCheckout`
- **Headers:** `Authorization: Bearer <Firebase ID Token>`, `Content-Type: application/json`

**Contoh Request Body:**
```json
{
  "fineId": "fine-123"
}
```

**Contoh Response Sukses:**
```json
{
  "ok": true,
  "data": {
    "orderId": "ORDER-fine-123-...",
    "redirectUrl": "https://app.sandbox.midtrans.com/snap/v4/redirection/...",
    "status": "pending"
  }
}
```

**Webhook:**
- **Method & URL:** `POST /webhooks/midtrans`
- **Dipanggil oleh:** Midtrans server-to-server.
- **Fungsi:** Verifikasi signature/notifikasi, cocokan order/nominal, update status transaksi secara idempoten. Aplikasi **tidak** menetapkan lunas dari URL redirect.

### 3.7 Data Firestore / Event Notifikasi (Pendukung)

Selain endpoint HTTP worker, sistem memakai Firestore real-time. Event notifikasi yang diproses worker Node.js:

| Kejadian | Penerima | Sumber Data | Target Buka |
|---|---|---|---|
| `session_scheduled` | Peserta sesi | `sessions` | Detail sesi |
| `session_opened` | Peserta sesi | `sessions` status open | Presensi/detail sesi |
| `schedule_changed` | Peserta sesi | perubahan jam/lab sesi | Detail sesi |
| `leave_decided` | Praktikan pengaju | `leave_requests` | Daftar izin |
| `fine_issued` | Pemilik denda | `fines` | Detail denda |
| `payment_success` / `payment_failed` | Pemilik denda | `payment_transactions` | Detail/riwayat denda |

## 4. Bukti Implementasi & Pengujian Singkat

### 4.1 Tangkapan Layar (Screenshot) Antarmuka Aplikasi

*Sajikan screenshot hasil running di emulator/perangkat fisik secara berdampingan atau berurutan sesuai alur fitur.*

| **Layar Login** | **Layar Dashboard Utama** | **Layar Detail / Input Data** |
|---|---|---|
| *[Tempel Screenshot 1]* | *[Tempel Screenshot 2]* | *[Tempel Screenshot 3]* |

| **Layar Scan QR / Presensi** | **Layar Izin** | **Layar Notifikasi / Denda** |
|---|---|---|
| *[Tempel Screenshot 4]* | *[Tempel Screenshot 5]* | *[Tempel Screenshot 6]* |

### 4.2 Checklist Pengujian Fungsional

| **No** | **Fitur yang Diuji** | **Skenario Pengujian** | **Hasil yang Diharapkan** | **Status** |
|---:|---|---|---|---|
| 1 | Login Pengguna | Isi email & password valid lalu tekan Masuk. | Login berhasil, profil/role terbaca, masuk ke beranda sesuai role. | [ ] Berhasil / [ ] Gagal |
| 2 | Validasi Login | Isi password salah / field kosong. | Muncul pesan error yang jelas, tidak crash. | [ ] Berhasil / [ ] Gagal |
| 3 | Google Login / Role Selection | Login Google akun baru tanpa profil role. | Masuk ke RoleSelection/flow pemilihan role sesuai aturan. | [ ] Berhasil / [ ] Gagal |
| 4 | Buka Sesi Asisten | Asisten membuka sesi dalam jendela yang valid. | Status sesi menjadi `open`, praktikan dapat melihat update real-time. | [ ] Berhasil / [ ] Gagal |
| 5 | QR Presensi | Praktikan scan QR valid di dalam geofence. | Server menerima check-in, presensi tersimpan, UI menampilkan sukses. | [ ] Berhasil / [ ] Gagal |
| 6 | QR Tidak Valid / Di Luar Geofence | Scan QR salah atau lokasi di luar radius. | Presensi ditolak dengan pesan error yang sesuai. | [ ] Berhasil / [ ] Gagal |
| 7 | Pengajuan Izin | Praktikan mengisi alasan valid dan kirim. | Izin tersimpan `pending`, AI klasifikasi tampil sebagai pendukung. | [ ] Berhasil / [ ] Gagal |
| 8 | Review Izin | Asisten menyetujui/menolak izin. | Status izin berubah, praktikan menerima notifikasi/inbox. | [ ] Berhasil / [ ] Gagal |
| 9 | Push Notification & Inbox | Trigger event sesi/izin/denda dari worker. | Notifikasi masuk ke device dan inbox `users/{uid}/notifications`; ketukan membuka layar target. | [ ] Berhasil / [ ] Gagal |
| 10 | Denda & Checkout Midtrans | Praktikan buka tagihan dan checkout. | Worker membuat transaksi Sandbox; status mengikuti webhook verifikasi backend. | [ ] Berhasil / [ ] Gagal |
| 11 | Dashboard Aslab | Aslab membuka beranda/filter periode. | Ringkasan lab, jadwal, riwayat, keuangan tampil sesuai cakupan. | [ ] Berhasil / [ ] Gagal |
| 12 | Firestore Rules | Jalankan `npm run test:rules`. | Kasus allow/deny penting lulus. | [ ] Berhasil / [ ] Gagal |

## 5. Catatan Teknis Tambahan (untuk Update Berkala)

### 5.1 Node.js Server sebagai Pengganti FCM/Cloud Functions

- Aplikasi menggunakan worker Node.js `ppk-notification-server` untuk push notification, inbox, antrean delivery, receipt, auto-close sesi, dan aksi server (`callServerAction`).
- Push dikirim melalui **Expo Push Service**, bukan integrasi FCM SDK langsung pada alur utama aplikasi.
- Secret seperti `EXPO_PUSH_ACCESS_TOKEN`, `ATTENDANCE_QR_SECRET`, `MIDTRANS_SERVER_KEY` disimpan di environment worker, bukan di repo mobile.
- Endpoint baru hanya aktif setelah worker di-deploy/restart.

### 5.2 Risiko / Item yang Perlu Diperbarui

- [ ] Isi identitas anggota, NIM, peran, dan persentase kontribusi nyata.
- [ ] Lampirkan screenshot terbaru semua fitur utama.
- [ ] Lampirkan flowchart per fitur/sprint.
- [ ] Lampirkan contoh request/response nyata dari Postman/log worker.
- [ ] Perbarui status issue terbuka yang memengaruhi fitur (mis. #85, #90, #91, #92).
- [ ] Konfirmasi status deploy worker, Firestore rules, dan konfigurasi Midtrans Sandbox/EAS.
- [ ] Jika mekanisme QR 15 menit/presensi manual (#91/#92) diimplementasikan, perbarui bagian Fitur 2/3.6/4.2.

### 5.3 Referensi Repo

- `README.md`
- `docs/README.md`
- `docs/sprint-4-prd.md`
- `docs/sprint-3-push-notifications.md`
- `docs/sprint-2-prd.md`
- `docs/sprint-2-firebase-and-ai.md`
- `spec/system-spec.md`
- `design.md`
- `src/services/sessionServer/serverAction.ts`
- `src/services/firestore/*`
- `functions/*`
