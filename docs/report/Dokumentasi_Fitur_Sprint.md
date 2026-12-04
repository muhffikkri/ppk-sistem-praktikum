# Dokumentasi Fitur & Alur Kerja (Sprint)

> **Status dokumen**: State terkini berdasarkan source code aplikasi (`ppk-sistem-praktikum`) dan worker server (`ppk-notification-server`).  
> **Tanggal pembaruan**: 2026-12-04  
> **Sumber**: `ppk-sistem-praktikum/src/features/*`, `src/app/AppNavigator.tsx`, `src/state/AuthContext.tsx`, `src/domain/*`, dan `ppk-notification-server/src/*`.

---

## 2.2 Rincian Fitur / Sprint

### Fitur 1: Autentikasi Pengguna, Pemilihan Peran, & Gate Navigasi

- **Deskripsi Sistem:**  
  Fitur ini menangani registrasi, login melalui email/kata sandi dan Google Sign-In (`expo-auth-session`), logout, serta pembatasan akses berdasarkan peran pengguna (`student`, `assistant`, dan `lab_assistant`). Aktor yang terlibat adalah Praktikan, Asprak, dan Aslab. Pada Sprint 1, pemilihan peran masih menggunakan mode demo lokal. Mulai Sprint 2 hingga state sekarang, sistem memvalidasi kredensial di sisi klien, memproses autentikasi melalui Firebase Auth, menyimpan sesi secara persisten dengan AsyncStorage, dan mendengarkan profil dari Firestore `users/{uid}` secara real-time. Jika login Google pertama kali (profil `users/{uid}` belum ada), pengguna diarahkan ke `RoleSelectionScreen` — opsi Asisten hanya tampil jika email pengguna terdaftar di koleksi `assistant_invites` (diundang oleh Aslab). Setelah profil praktikan tersimpan, aplikasi memanggil `POST /claimPlacements` untuk mengaktifkan penempatan kelas yang masih menunggu. Saat offline, koneksi gagal, kredensial salah, atau profil gagal dimuat, `AuthContext` menampilkan pesan kesalahan yang ramah pengguna dan `AppNavigator` menahan pengguna di `AuthStack` tanpa akses ke data praktikum.

- **Komponen Utama:** `src/features/auth/*` (`LandingScreen`, `LoginScreen`, `RegisterScreen`, `RoleSelectionScreen`), `src/state/AuthContext.tsx`, `src/app/AppNavigator.tsx`, `src/services/firestore/assistantInviteService.ts`, `src/services/sessionServer/enrollment.ts` (`claimPendingPlacements`).

- **Flowchart Fitur 1:**

```mermaid
flowchart TD
    A(["Mulai"]) --> B{"Sesi Firebase Auth<br/>Tersimpan?"}
    B -- "Tidak" --> C["Tampilkan AuthStack<br/>(Landing / Login / Register)"]
    C --> D["Input Email & Password<br/>atau Google Sign-In"]
    D --> E{"Validasi & Autentikasi<br/>Firebase Auth Berhasil?"}
    E -- "Gagal / Offline" --> F["Tampilkan Pesan Error<br/>Tetap di AuthStack"]
    F --> C
    E -- "Berhasil" --> G["Baca Profil Real-Time<br/>Firestore users/{uid}"]
    B -- "Ya" --> G
    G --> H{"Profil users/{uid}<br/>Sudah Ada?"}
    H -- "Belum (Google Baru)" --> I["Arahkan ke RoleSelectionScreen<br/>(Cek assistant_invites)"]
    I --> J["Simpan Profil & Role<br/>+ Panggil POST /claimPlacements"]
    J --> K["Masuk DockTabs Sesuai Role"]
    H -- "Sudah Ada" --> K{"Role Pengguna?"}
    K -- "student" --> L["Beranda / Jadwal / Presensi<br/>Praktikan"]
    K -- "assistant" --> M["Beranda / Jadwal / Presensi<br/>Asprak"]
    K -- "lab_assistant" --> N["Dashboard Organisasi &<br/>Analitik Aslab"]
```

---

### Fitur 2: Manajemen Kelas, Jadwal, Pola Mingguan, & Sesi Praktikum

- **Deskripsi Sistem:**  
  Fitur ini menangani pengelolaan kelas praktikum, penjadwalan pertemuan satuan maupun pola mingguan, pergeseran jadwal, pembuatan sesi pengganti, serta pembukaan dan penutupan sesi secara real-time. Aktor yang terlibat adalah Aslab, Asprak, dan Praktikan. Aslab dapat membuat/mengedit kelas serta membuat pola jadwal mingguan melalui `POST /createSchedulePattern` (worker memeriksa bentrok lab dan Asprak secara transaksional). Asprak dan Aslab dapat menggeser jadwal (`POST /rescheduleSession`) atau membuat sesi pengganti (`POST /createReplacementSession`), serta membuka sesi (`POST /openSession`) mulai 15 menit sebelum jadwal hingga `endsAt`, dengan aturan satu Asprak hanya boleh memiliki satu sesi `open` pada satu waktu. Worker Node.js secara periodik (tiap menit) menutup sesi `open` tepat saat `endsAt` dan menandai sesi `scheduled` yang terlewat menjadi `missed`. Jika koneksi gagal saat membuka atau mengubah jadwal, `openSession.ts` / `scheduleActions.ts` menampilkan pesan error dan status sesi tetap aman di server.

- **Komponen Utama:** `src/features/assistant/*` (`AssistantClassListScreen`, `AssistantClassFormScreen`, `AssistantSessionFormScreen`, `AssistantSessionDetailScreen`), `src/features/calendar/SchedulePatternScreen.tsx`, `src/app/CalendarScreen.tsx`, `src/services/sessionServer/openSession.ts`, `src/services/sessionServer/scheduleActions.ts`, `ppk-notification-server/src/scheduleActions.js`, `sessionActions.js`.

- **Flowchart Fitur 2:**

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Aslab / Asprak Buka<br/>Kelola Jadwal atau Detail Sesi"]
    B --> C{"Jenis Aksi?"}
    C -- "Buat Pola Mingguan (Aslab)" --> D["POST /createSchedulePattern"]
    D --> E["Worker Cek Bentrok Lab & Asprak<br/>dalam Transaksi"]
    E --> F["Kembalikan Daftar created & rejected"]
    C -- "Geser / Sesi Pengganti" --> G["POST /rescheduleSession atau<br/>POST /createReplacementSession"]
    G --> E
    C -- "Buka Sesi (Asprak/Aslab)" --> H["POST /openSession"]
    H --> I{"Validasi Window 15 Menit<br/>& Tidak Ada Sesi Open Lain?"}
    I -- "Gagal / Konflik" --> J["Response 403/404/409<br/>Tampilkan Banner Error"]
    I -- "Berhasil" --> K["Status Sesi = open<br/>Sync Real-Time ke Praktikan"]
    K --> L["Worker Auto-Close Berjalan Tiap Menit<br/>(Tutup Tepat Saat endsAt)"]
    L --> M(["Selesai"])
```

---

### Fitur 3: Presensi QR Dinamis, Geofence, & Koreksi Presensi Asprak

- **Deskripsi Sistem:**  
  Fitur ini menangani proses presensi praktikan menggunakan QR Code dinamis dan verifikasi lokasi GPS (geofence), serta pengelolaan presensi manual/koreksi oleh Asprak. Aktor yang terlibat adalah Asprak dan Praktikan. Saat sesi berstatus `open`, Asprak membuka `AssistantSessionQrScreen` yang meminta token HMAC-SHA256 berdurasi 30 detik melalui `POST /issueAttendanceQr`. Praktikan memindai QR lewat `BarcodeScanScreen` (`expo-camera`), mengambil koordinat perangkat lewat `expo-location`, lalu mengirimkannya ke `POST /submitQrCheckIn`. Worker memverifikasi tanda tangan dan masa berlaku token QR, keanggotaan praktikan, status izin (`leave_approved`), jarak haversine terhadap koordinat & radius lab, akurasi GPS, serta ketepatan waktu (`ontime` atau `late` + penerbitan denda otomatis jika melewati toleransi). Jika perangkat praktikan bermasalah, Asprak dapat melakukan absen manual (`POST /manualCheckIn`), membatalkan absen (`POST /cancelAttendance`), atau mengoreksi ketepatan waktu (`POST /correctAttendance`) yang otomatis menyesuaikan tagihan denda di Firestore.

> **Catatan state 2026-12-04:** Issue #91 (QR 15 menit) sudah ditutup dan perubahan tampilan/`functions/attendanceQr.cjs` sudah masuk, tetapi worker `ppk-notification-server` masih memakai slot 30 detik. Sampai worker diselaraskan, QR yang ditampilkan akan kedaluwarsa dalam ±30 detik.

- **Komponen Utama:** `src/features/assistant/AssistantSessionQrScreen.tsx`, `AssistantAttendanceRosterScreen.tsx`, `src/features/checkin/*` (`BarcodeScanScreen`, `StudentCheckInScreen`), `src/services/firestore/attendanceQrService.ts`, `src/services/sessionServer/attendanceActions.ts`, `src/domain/geofenceRules.ts`, `ppk-notification-server/src/backendActions.js`, `attendanceActions.js`.

- **Flowchart Fitur 3:**

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Asprak Buka QR Sesi<br/>POST /issueAttendanceQr (Rotasi 30 dtk)"]
    B --> C["Praktikan Scan QR via Camera<br/>+ Ambil Lokasi GPS Perangkat"]
    C --> D["Kirim ke POST /submitQrCheckIn"]
    D --> E{"Token Valid, Peserta Sah,<br/>Belum Absen, & Izin Tidak Approved?"}
    E -- "Tidak" --> F["Response 400/403/409<br/>Tampilkan Pesan Penolakan"]
    E -- "Ya" --> G{"Lokasi Akurat &<br/>Dalam Radius Geofence Lab?"}
    G -- "Di Luar Radius / GPS Buruk" --> F
    G -- "Dalam Radius" --> H["Simpan attendance/{sessionId}_{uid}"]
    H --> I{"Lewat Batas Toleransi?"}
    I -- "Tepat Waktu" --> J["punctuality = ontime<br/>Tampilkan Sukses"]
    I -- "Terlambat" --> K["punctuality = late<br/>Worker Terbitkan Denda Otomatis"]
    K --> J
    J --> L(["Selesai"])
```

---

### Fitur 4: Pengajuan Izin & Review Asisten

- **Deskripsi Sistem:**  
  Fitur ini menangani pengajuan izin ketidakhadiran oleh praktikan serta peninjauan dan pencatatan izin manual oleh asisten. Aktor yang terlibat adalah Praktikan dan Asprak. Praktikan memilih sesi yang memenuhi syarat dan mengirimkan alasan izin melalui `StudentLeaveRequestFormScreen` ke koleksi `leave_requests/{sessionId}_{studentId}` dengan status awal `pending`. Asprak meninjau daftar pengajuan melalui `AssistantLeaveReviewListScreen` dan memberikan keputusan `approved` atau `rejected`. Untuk kondisi khusus (misalnya praktikan melampirkan bukti langsung ke Asprak), Asprak dapat membuat izin manual via `POST /createManualLeave` yang langsung berstatus `approved`. Worker Node.js memantau perubahan `leave_requests` untuk mengirim notifikasi ke Asprak saat izin diajukan dan ke Praktikan saat izin diputuskan, serta menandai izin `pending` yang melewati 1×24 jam setelah sesi berakhir sebagai `expired`.

- **Komponen Utama:** `src/features/leave/*` (`StudentLeaveRequestFormScreen`, `StudentLeaveListScreen`, `AssistantLeaveReviewListScreen`, `LeaveProvider.tsx`), `src/services/firestore/leaveService.ts`, `src/domain/leaveRules.ts`, `ppk-notification-server/src/attendanceActions.js` (`createManualLeave`, `expireLeaves`).

- **Flowchart Fitur 4:**

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Praktikan Isi Form Izin<br/>(StudentLeaveRequestForm)"]
    B --> C{"Validasi Aturan Izin<br/>& Koneksi Aktif?"}
    C -- "Tidak Valid / Offline" --> D["Tampilkan Pesan Validasi / Error"]
    C -- "Valid" --> E["Simpan leave_requests/{sessionId}_{uid}<br/>Status = pending"]
    E --> F["Worker Kirim Notifikasi<br/>ke Asprak Sesi"]
    F --> G{"Keputusan Asprak?"}
    G -- "Setujui (Approved)" --> H["Status = approved<br/>Praktikan Tidak Kena Denda & Blokir Check-in"]
    G -- "Tolak (Rejected)" --> I["Status = rejected"]
    G -- "Tidak Diputuskan > 24 Jam" --> J["Worker Tandai Status = expired"]
    H --> K["Worker Kirim Notifikasi<br/>Keputusan ke Praktikan"]
    I --> K
    K --> L(["Selesai"])
```

---

### Fitur 5: Manajemen Lab, Peta, Impor Data, & Penempatan Peserta

- **Deskripsi Sistem:**  
  Fitur ini menangani pengelolaan master laboratorium (koordinat, radius geofence, status aktif), visualisasi peta lokasi lab, impor data massal dari CSV, undangan Asprak, serta penempatan praktikan ke kelas praktikum. Aktor yang terlibat adalah Aslab (pengelola penuh), serta Asprak dan Praktikan (melihat peta lab). Aslab dapat menambah/mengubah lab, mengimpor daftar lab atau praktikan dari file CSV dengan pratinjau validasi per baris (`AslabLabImportScreen` → `POST /importLab` / `POST /placeStudents`), menghapus lab secara aman (`POST /deleteLabSafely` yang menolak penghapusan jika lab masih dirujuk sesi/kelas), mengundang Asprak via email (`POST /inviteAssistants`), serta menempatkan praktikan berdasarkan daftar email/NIM atau kelas kuliah + angkatan (`POST /placeStudents`, dengan penyimpanan otomatis ke `pending_placements` bagi mahasiswa yang belum mendaftar). Peta (`LabMapsScreen`) menampilkan seluruh lab aktif beserta tombol posisi perangkat yang terintegrasi dengan `LocationPermissionGate`.

- **Komponen Utama:** `src/features/labs/*` (`AssistantLabListScreen`, `AssistantLabFormScreen`, `AslabLabImportScreen`, `AslabInviteAssistantsScreen`), `src/features/maps/LabMapsScreen.tsx`, `src/services/firestore/labService.ts`, `labImportService.ts`, `src/services/sessionServer/enrollment.ts`, `ppk-notification-server/src/backendActions.js`, `enrollmentActions.js`.

- **Flowchart Fitur 5:**

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Aslab Buka Menu Lab / Impor / Penempatan"]
    B --> C{"Aksi yang Dipilih?"}
    C -- "Impor Lab CSV" --> D["Parse & Pratinjau Baris CSV"]
    D --> E["Kirim Baris Valid ke POST /importLab"]
    E --> F["Tampilkan Ringkasan Berhasil / Gagal"]
    C -- "Hapus Lab" --> G["POST /deleteLabSafely"]
    G --> H{"Masih Dipakai Kelas/Sesi?"}
    H -- "Ya" --> I["Tolak (lab_in_use)<br/>Sarankan Nonaktifkan Lab"]
    H -- "Tidak" --> J["Hapus Dokumen Lab"]
    C -- "Tempatkan Praktikan" --> K["POST /placeStudents<br/>(Email/NIM atau Kelas+Angkatan)"]
    K --> L{"Akun Praktikan<br/>Sudah Terdaftar?"}
    L -- "Ya" --> M["Tambahkan ke Roster Kelas & Sesi Scheduled"]
    L -- "Belum" --> N["Simpan ke pending_placements<br/>(Diklaim Saat Registrasi)"]
    F --> O(["Selesai"])
    I --> O
    J --> O
    M --> O
    N --> O
```

---

### Fitur 6: Denda Keterlambatan, Pembayaran Midtrans, & Riwayat Transaksi

- **Deskripsi Sistem:**  
  Fitur ini menangani penagihan denda akibat keterlambatan presensi, proses pembayaran non-tunai menggunakan Midtrans Snap Sandbox, verifikasi webhook server-to-server, sinkronisasi status, dan pencatatan riwayat transaksi. Aktor yang terlibat adalah Praktikan, Worker Node.js, dan Midtrans Sandbox. Praktikan melihat daftar tagihan pada `StudentFineListScreen` dan rinciannya di `StudentFineDetailScreen`. Saat menekan bayar, aplikasi memanggil `POST /createFineCheckout`. Worker membuat `order_id` yang selalu ≤50 karakter (fungsi `midtransOrderId`), menyimpan transaksi `pending` di `payment_transactions/{orderId}`, dan menautkannya ke `fines/{fineId}.paymentOrderId`. Bila masih ada order `pending` dengan halaman Snap yang belum kedaluwarsa (60 menit), worker mengembalikan order yang sama sehingga ketuk ganda tidak membuat transaksi baru. Halaman Snap dibuka di browser dalam aplikasi; setelah browser ditutup, aplikasi memanggil `POST /syncFinePayment` untuk meminta worker mengecek status resmi. Midtrans juga memanggil `POST /webhooks/midtrans`; worker memverifikasi signature SHA-512, mengambil status resmi dari Midtrans Status API, mencocokkan nominal, lalu memperbarui `payment_transactions` dan `fines` secara idempoten. Status `success` tidak pernah turun, denda yang sudah dibebaskan tidak berubah menjadi lunas (ditandai `reconciliation`), dan transaksi yang tidak menerima webhook disapu tiap 5 menit. Pembebasan denda saat transaksi masih `pending` membatalkan order ke Midtrans tanpa mengirim notifikasi gagal.

- **Komponen Utama:** `src/features/fines/*` (`StudentFineListScreen`, `StudentFineDetailScreen`, `StudentPaymentHistoryScreen`, `useFineCheckout.ts`), `src/services/firestore/fineService.ts`, `paymentService.ts` (`createFineCheckout`, `syncFinePayment`), `src/domain/fineRules.ts`, `finePayment.ts`, `ppk-notification-server/src/backendActions.js` (`createFineCheckout`, `syncFinePayment`, `cancelWaivedFinePayment`, `sweepPendingPayments`, `midtransWebhook`), `src/paymentRules.js`.

- **Flowchart Fitur 6:**

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Praktikan Buka Daftar / Detail Denda<br/>(Status = unpaid)"]
    B --> C["Tekan Bayar → POST /createFineCheckout"]
    C --> D{"Order pending dengan<br/>redirectUrl masih berlaku?"}
    D -- "Ya" --> F["Pakai Ulang orderId & redirectUrl"]
    D -- "Tidak" --> E["Worker Buat order_id ≤50 Karakter<br/>+ Request Snap Redirect URL"]
    E -- "Gagal" --> G["Transaksi Failed +<br/>Tampilkan Pesan Error"]
    E -- "Berhasil" --> F
    F --> H["Buka Midtrans Snap<br/>Praktikan Lakukan Pembayaran"]
    H --> I["Browser Ditutup →<br/>POST /syncFinePayment"]
    H --> J["Midtrans Kirim Callback →<br/>POST /webhooks/midtrans"]
    I --> K{"Status Resmi &<br/>Nominal Cocok?"}
    J --> K
    K -- "Tidak" --> L["Tolak / Abaikan"]
    K -- "Ya" --> M["Update payment_transactions & fines<br/>(Idempoten, success Tidak Turun)"]
    M --> N["Notifikasi Pembayaran<br/>& UI Update Real-Time"]
    N --> O(["Selesai"])
```

---

### Fitur 7: Push Notification, Inbox, & Dashboard Analitik Aslab

- **Deskripsi Sistem:**  
  Fitur ini mencakup dua kapabilitas lintas sistem: (1) sistem notifikasi real-time berbasis Expo Push Service + inbox Firestore, dan (2) dashboard operasional & analitik presensi khusus Aslab. Aktor yang terlibat adalah Praktikan, Asprak, Aslab, Worker Node.js, dan Expo Push Service. Aplikasi mendaftarkan `ExpoPushToken` ke `users/{uid}/push_tokens/{installationId}` dan menghapusnya saat logout. Worker Node.js memantau perubahan `sessions`, `leave_requests`, `fines`, serta event pembayaran/presensi manual untuk menulis inbox `users/{uid}/notifications`, membuat antrean `push_delivery`, mengirim push ke Expo, dan memeriksa receipt (dengan retry eksponensial dan pembersihan token `DeviceNotRegistered`). Di aplikasi, `NotificationInboxContext` menyalakan indikator `NotificationDot` pada pintasan terkait dan mengarahkan ketukan notifikasi ke layar target. Khusus Aslab, `AslabScheduleScreen` dan `AslabAttendanceScreen` menampilkan ringkasan lab, grafik tren presensi, pengelompokan per lab, serta drill-down roster sesi melalui `POST /getAslabAttendanceAnalytics` dan `POST /getAslabAttendanceRoster`.

- **Komponen Utama:** `src/features/notifications/*`, `src/features/permissions/*`, `src/features/dashboard/*` (`AslabScheduleScreen`, `AslabAttendanceScreen`, `AslabAttendanceRosterScreen`), `src/state/NotificationInboxContext.tsx`, `src/services/notifications/pushNotificationService.ts`, `src/services/sessionServer/aslabAnalytics.ts`, `ppk-notification-server/src/index.js`, `pushEvents.js`, `aslabAnalyticsRules.js`.

- **Flowchart Fitur 7:**

```mermaid
flowchart TD
    A(["Event Terjadi di Firestore / Worker<br/>(Sesi, Izin, Denda, Pembayaran)"]) --> B["Worker Tulis Inbox<br/>users/{uid}/notifications"]
    B --> C["Buat Antrean push_delivery<br/>(ID Deterministik)"]
    C --> D["Worker Kirim ke Expo Push Service<br/>+ Cek Receipt & Retry"]
    D --> E["Perangkat Terima Push &<br/>NotificationDot Menyala di Inbox"]
    E --> F["Pengguna Ketuk Notifikasi →<br/>Navigasi ke Layar Target"]
    F --> G(["Selesai"])

    H(["Aslab Buka Dashboard Analitik"]) --> I["Pilih Rentang Periode →<br/>POST /getAslabAttendanceAnalytics"]
    I --> J["Tampilkan Grafik Tren & Kartu Per Lab"]
    J --> K["Pilih Sesi → POST /getAslabAttendanceRoster"]
    K --> L["Tampilkan Detail Roster Praktikan"]
```
