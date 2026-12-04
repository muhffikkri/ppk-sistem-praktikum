# Dokumentasi API & Contoh Response Endpoint

> **Status dokumen**: State terkini berdasarkan source code aplikasi (`ppk-sistem-praktikum`) dan worker server (`ppk-notification-server`).  
> **Tanggal pembaruan**: 2026-12-04  
> **Sumber**: `ppk-notification-server/src/index.js`, `backendActions.js`, `paymentRules.js`, `scheduleActions.js`, `attendanceActions.js`, `enrollmentActions.js`, serta `ppk-sistem-praktikum/src/services/sessionServer/*` dan `src/services/firestore/*`.

---

## 3. Dokumentasi API & Contoh Response Endpoint

Aplikasi **PPK Mobile** menggunakan kombinasi **Firebase Auth + Cloud Firestore** (untuk autentikasi dan pembacaan data real-time) dan **Node.js Worker HTTP API** (`ppk-notification-server`) untuk seluruh aksi bisnis terproteksi, validasi server-side, integrasi Midtrans, analitik Aslab, serta pengiriman push notification melalui Expo Push Service.

Di aplikasi mobile, seluruh endpoint worker (kecuali `/openSession` yang memakai `openSessionOnServer` di `src/services/sessionServer/openSession.ts`) dipanggil melalui helper terpusat `callServerAction<T>(path, body)` di `src/services/sessionServer/serverAction.ts`.

### Ringkasan Seluruh Endpoint HTTP (`ppk-notification-server`)

| No | Method & Path | Autentikasi | Peran Diizinkan | Fungsi Utama |
|---:|---|---|---|---|
| 1 | `GET /health` | Tidak ada | Publik / Monitoring | Cek kesehatan worker, status watcher, dan timestamp antrean |
| 2 | `POST /openSession` | Bearer Firebase ID Token | `assistant`, `lab_assistant` | Membuka sesi praktikum (`scheduled` → `open`) |
| 3 | `POST /issueAttendanceQr` | Bearer Firebase ID Token | `assistant`, `lab_assistant` | Menerbitkan token QR presensi (berlaku 30 detik) |
| 4 | `POST /submitQrCheckIn` | Bearer Firebase ID Token | `student` | Submit presensi QR + validasi geofence & ketepatan waktu |
| 5 | `POST /manualCheckIn` | Bearer Firebase ID Token | `assistant`, `lab_assistant` | Absen manual praktikan oleh Asprak |
| 6 | `POST /cancelAttendance` | Bearer Firebase ID Token | `assistant`, `lab_assistant` | Batalkan presensi & bebaskan denda |
| 7 | `POST /correctAttendance` | Bearer Firebase ID Token | `assistant`, `lab_assistant` | Koreksi status `ontime` ↔ `late` & sesuaikan denda |
| 8 | `POST /createManualLeave` | Bearer Firebase ID Token | `assistant`, `lab_assistant` | Buat izin manual (langsung `approved`) |
| 9 | `POST /createSchedulePattern` | Bearer Firebase ID Token | `lab_assistant` | Buat pola jadwal mingguan |
| 10 | `POST /rescheduleSession` | Bearer Firebase ID Token | `assistant`, `lab_assistant` | Geser jadwal / lab satu pertemuan |
| 11 | `POST /createReplacementSession` | Bearer Firebase ID Token | `assistant`, `lab_assistant` | Buat sesi pengganti untuk sesi batal/terlewat |
| 12 | `POST /placeStudents` | Bearer Firebase ID Token | `lab_assistant` | Tempatkan praktikan ke kelas (daftar atau kelas+angkatan) |
| 13 | `POST /claimPlacements` | Bearer Firebase ID Token | `student` | Klaim penempatan menunggu setelah registrasi |
| 14 | `POST /inviteAssistants` | Bearer Firebase ID Token | `lab_assistant` | Undang Asprak massal lewat email |
| 15 | `POST /resolveStudentByEmail` | Bearer Firebase ID Token | `assistant`, `lab_assistant` | Cari profil minimum praktikan berdasarkan email |
| 16 | `POST /importLab` | Bearer Firebase ID Token | `lab_assistant` | Impor atau perbarui satu data laboratorium |
| 17 | `POST /deleteLabSafely` | Bearer Firebase ID Token | `lab_assistant` | Hapus lab jika tidak dirujuk kelas/sesi |
| 18 | `POST /getAslabAttendanceAnalytics` | Bearer Firebase ID Token | `lab_assistant` | Agregasi analitik presensi lintas lab & tren harian |
| 19 | `POST /getAslabAttendanceRoster` | Bearer Firebase ID Token | `lab_assistant` | Roster detail presensi & izin satu sesi |
| 20 | `POST /createFineCheckout` | Bearer Firebase ID Token | `student` (pemilik denda) | Buat atau pakai ulang checkout Midtrans Snap |
| 21 | `POST /syncFinePayment` | Bearer Firebase ID Token | `student` (pemilik denda) | Sinkronkan status pembayaran dari Midtrans setelah kembali dari Snap |
| 22 | `POST /webhooks/midtrans` | Midtrans SHA-512 Signature | Server Midtrans | Terima notifikasi pembayaran & perbarui status denda |

> **Catatan endpoint client-side fallback:** Di `src/services/firestore/assignableUserService.ts`, terdapat fallback ke `POST /listAssignableUsers` jika query Firestore `users` ditolak rules, namun endpoint tersebut tidak disediakan oleh `ppk-notification-server` saat ini (UI tetap berjalan dengan fallback pencarian lokal & input email/NIM langsung).

> **Aksi internal (bukan HTTP):** `sweepPendingPayments()` dijalankan worker tiap 5 menit untuk transaksi `pending` yang lebih tua dari 10 menit, dan `cancelWaivedFinePayment()` dipanggil aksi pembebasan denda. Keduanya memakai jalur yang sama dengan `/syncFinePayment`, sehingga bentuk respons tidak diekspos ke aplikasi.

---

### Kontrak Umum `callServerAction` & Penanganan Error Mobile

- **Base URL:** `EXPO_PUBLIC_NOTIFICATION_SERVER_URL` (mis. `https://worker.ppk.example.com`)
- **Headers Standar:**
  - `Content-Type: application/json`
  - `Accept: application/json`
  - `Authorization: Bearer <Firebase ID Token>`

#### Format Response Umum Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {}
}
```

*(Khusus `POST /openSession` mengembalikan `{ "ok": true, "sessionId": "..." }` tanpa pembungkus `data`.)*

#### Format Response Umum Gagal (`4xx` / `5xx`)

```json
{
  "ok": false,
  "reason": "unauthenticated",
  "message": "Sesi login tidak valid. Silakan login ulang."
}
```

#### Penanganan di Aplikasi Mobile (`serverAction.ts` & `sessionServerResult.ts`)

1. Sebelum memanggil `fetch`, aplikasi mengambil `auth.currentUser?.getIdToken()`. Jika kosong, langsung melempar `SessionServerError('Harus login.', 'unauthenticated', 401)`.
2. Jika `EXPO_PUBLIC_NOTIFICATION_SERVER_URL` kosong, melempar `SessionServerError('Server sesi belum dikonfigurasi.', 'server_not_configured', 0)`.
3. Jika `fetch` gagal (offline/timeout), melempar `SessionServerError('Server tidak dapat dihubungi.', 'network_error', 0)`.
4. Jika `!response.ok || !payload?.ok`, aplikasi membaca `payload.reason` dan `payload.message` (atau fallback dari `sessionServerStatusMessage(status)` untuk kode 400, 401, 403, 404, 409, 422, 500) lalu mengubahnya menjadi `AsyncActionResult` (`{ ok: false, reason, message }`) atau menampilkan `Banner` / `ErrorState` di UI.

---

### 3.1 Endpoint Health Check

- **Method & URL:** `GET /health`
- **Headers:** `Accept: application/json`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "ready": {
    "sessions": true,
    "leave_requests": true,
    "fines": true
  },
  "watched": {
    "sessions": 12,
    "leave_requests": 3,
    "fines": 5
  },
  "lastQueueAt": "2026-12-02T00:00:00.000Z",
  "lastSessionCloseAt": "2026-12-02T00:00:00.000Z",
  "lastPaymentSweepAt": "2026-12-02T00:05:00.000Z"
}
```

**Penjelasan Atribut:** Dipakai untuk memantau kesiapan listener Firestore pada worker, jumlah dokumen aktif yang dipantau di memori, serta waktu eksekusi terakhir antrean push, auto-close sesi, dan penyapu transaksi pembayaran.

---

### 3.2 Endpoint Buka Sesi Praktikum (`openSession`)

- **Method & URL:** `POST /openSession`
- **Headers:** `Content-Type: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "sessionId": "ses_pbd_a1_01"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "sessionId": "ses_pbd_a1_01"
}
```

#### Contoh Response Gagal (`409 Conflict` / `403 Forbidden` / `404 Not Found`)

```json
{
  "ok": false,
  "reason": "active_session_conflict",
  "message": "Asprak sudah memiliki sesi terbuka. Tutup sesi tersebut sebelum membuka sesi ini."
}
```

Kemungkinan `reason` lain: `session_not_found` (404), `forbidden` (403), `invalid_status` (409), `outside_window` (409), `invalid_argument` (400), `unauthenticated` (401).

**Penanganan di Aplikasi Mobile:** `openSessionOnServer(sessionId)` di `src/services/sessionServer/openSession.ts` mengembalikan `AsyncActionResult`. Layar `AssistantSessionDetailScreen` menghentikan loading dan menampilkan banner kesalahan jika `ok === false`.

---

### 3.3 Endpoint Terbitkan QR Presensi (`issueAttendanceQr`)

- **Method & URL:** `POST /issueAttendanceQr`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "sessionId": "ses_pbd_a1_01"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "token": "ses_pbd_a1_01.1764633600000.8f9c2a1e4d...",
    "slot": 1764633600000,
    "expiresAt": "2026-12-02T00:00:30.000Z"
  }
}
```

**Penjelasan Atribut:** `token` berisi `{sessionId}.{slotMs}.{hmacSha256}` yang berganti setiap 30 detik. `expiresAt` dipakai UI untuk menghitung mundur rotasi QR berikutnya.

> **Catatan state 2026-12-04:** Perubahan durasi QR menjadi 15 menit (issue #91) sudah diterapkan di `functions/attendanceQr.cjs` dan tampilan `AssistantSessionQrScreen`, tetapi worker `ppk-notification-server` yang dipanggil aplikasi masih menerbitkan token slot 30 detik (`QR_SLOT_MS`). Kedua implementasi perlu diselaraskan sebelum rilis; dokumen ini mengikuti perilaku worker saat ini.

#### Contoh Response Gagal (`409 Conflict`)

```json
{
  "ok": false,
  "reason": "invalid_status",
  "message": "Sesi tidak sedang dibuka."
}
```

**Penanganan di Aplikasi Mobile:** `requestAttendanceQr(sessionId)` di `src/services/firestore/attendanceQrService.ts` me-render QR di `AssistantSessionQrScreen` atau menampilkan `ErrorState` dengan tombol coba lagi.

---

### 3.4 Endpoint Submit Presensi QR (`submitQrCheckIn`)

- **Method & URL:** `POST /submitQrCheckIn`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "sessionId": "ses_pbd_a1_01",
  "token": "ses_pbd_a1_01.1764633600000.8f9c2a1e4d...",
  "location": {
    "latitude": -7.051944,
    "longitude": 110.438056,
    "accuracyMeters": 14.5
  }
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "attendanceId": "ses_pbd_a1_01_uidPraktikan01",
    "checkedInAt": "2026-12-02T00:00:12.340Z",
    "distanceMeters": 18
  }
}
```

#### Contoh Response Gagal (`409 Conflict`)

```json
{
  "ok": false,
  "reason": "outside_geofence",
  "message": "Kamu berada di luar area laboratorium."
}
```

Kemungkinan `reason` lain: `invalid_qr`, `session_not_found`, `invalid_status`, `outside_window`, `not_participant`, `lab_not_linked`, `lab_inactive`, `location_unavailable`, `inaccurate_location`, `leave_approved`, `already_checked_in`.

**Penanganan di Aplikasi Mobile:** `checkInWithQr(input)` di `src/services/firestore/attendanceQrService.ts` menghentikan proses check-in pada `StudentCheckInScreen` dan menampilkan pesan error dari `message`.

---

### 3.5 Endpoint Absen Manual (`manualCheckIn`)

- **Method & URL:** `POST /manualCheckIn`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "sessionId": "ses_pbd_a1_01",
  "studentId": "uidPraktikan01",
  "reason": "Kamera perangkat praktikan bermasalah saat scan QR"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "attendanceId": "ses_pbd_a1_01_uidPraktikan01",
    "punctuality": "ontime"
  }
}
```

#### Contoh Response Gagal (`409 Conflict`)

```json
{
  "ok": false,
  "reason": "already_checked_in",
  "message": "Praktikan sudah absen di sesi ini."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil melalui `manualCheckIn(input)` di `src/services/sessionServer/attendanceActions.ts` dari roster asisten. Worker juga mengirim notifikasi `attendance_manual` ke praktikan.

---

### 3.6 Endpoint Batalkan Presensi (`cancelAttendance`)

- **Method & URL:** `POST /cancelAttendance`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "sessionId": "ses_pbd_a1_01",
  "studentId": "uidPraktikan01",
  "reason": "Salah pilih nama praktikan saat absen manual"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "sessionId": "ses_pbd_a1_01",
    "studentId": "uidPraktikan01"
  }
}
```

#### Contoh Response Gagal (`404 Not Found` / `409 Conflict`)

```json
{
  "ok": false,
  "reason": "not-found",
  "message": "Praktikan belum absen di sesi ini."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil melalui `cancelAttendance(input)` di `src/services/sessionServer/attendanceActions.ts`. Worker menghapus dokumen `attendance`, membebaskan denda belum lunas terkait, dan mencatat log di `attendance_corrections`.

---

### 3.7 Endpoint Koreksi Ketepatan Waktu (`correctAttendance`)

- **Method & URL:** `POST /correctAttendance`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "sessionId": "ses_pbd_a1_01",
  "studentId": "uidPraktikan01",
  "punctuality": "ontime",
  "reason": "Praktikan sudah hadir tepat waktu namun jaringan lab lambat"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "sessionId": "ses_pbd_a1_01",
    "studentId": "uidPraktikan01",
    "punctuality": "ontime"
  }
}
```

#### Contoh Response Gagal (`409 Conflict`)

```json
{
  "ok": false,
  "reason": "failed-precondition",
  "message": "Status absen sudah sesuai."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil melalui `correctAttendance(input)` di `src/services/sessionServer/attendanceActions.ts`. Worker otomatis membebaskan denda jika dikoreksi menjadi `ontime`, atau menerbitkan denda jika dikoreksi menjadi `late`.

---

### 3.8 Endpoint Izin Manual (`createManualLeave`)

- **Method & URL:** `POST /createManualLeave`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "sessionId": "ses_pbd_a1_01",
  "studentId": "uidPraktikan01",
  "reason": "Praktikan sakit dan melampirkan surat dokter ke Asprak"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "leaveId": "ses_pbd_a1_01_uidPraktikan01"
  }
}
```

#### Contoh Response Gagal (`409 Conflict`)

```json
{
  "ok": false,
  "reason": "failed-precondition",
  "message": "Praktikan sudah memiliki catatan izin atau presensi pada sesi ini."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil melalui `createManualLeave(input)` di `src/services/sessionServer/attendanceActions.ts`. Izin langsung berstatus `approved` dengan `manual: true` dan `aiPrediction: null`.

---

### 3.9 Endpoint Buat Pola Jadwal Mingguan (`createSchedulePattern`)

- **Method & URL:** `POST /createSchedulePattern`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "classId": "cls_pbd_a1",
  "labId": "lab_kom_1",
  "firstDate": "2026-12-07",
  "startHour": 8,
  "endHour": 10,
  "meetingCount": 12
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "patternId": "pat_abc123",
    "created": ["ses_01", "ses_02", "ses_03"],
    "rejected": [
      {
        "meetingNumber": 4,
        "startsAt": "2026-12-28T01:00:00.000Z",
        "message": "Jadwal bentrok dengan sesi lain di lab yang sama."
      }
    ]
  }
}
```

#### Contoh Response Gagal (`403 Forbidden` / `400 Bad Request`)

```json
{
  "ok": false,
  "reason": "permission-denied",
  "message": "Hanya Aslab yang dapat membuat pola jadwal."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil oleh `createSchedulePattern(input)` di `src/services/sessionServer/scheduleActions.ts` dari `SchedulePatternScreen`. UI menampilkan ringkasan sesi yang berhasil dibuat dan daftar pertemuan yang ditolak karena bentrok.

---

### 3.10 Endpoint Geser Jadwal Sesi (`rescheduleSession`)

- **Method & URL:** `POST /rescheduleSession`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "sessionId": "ses_pbd_a1_01",
  "startsAt": "2026-12-08T03:00:00.000Z",
  "endsAt": "2026-12-08T05:00:00.000Z",
  "labId": "lab_kom_2"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "sessionId": "ses_pbd_a1_01"
  }
}
```

#### Contoh Response Gagal (`409 Conflict`)

```json
{
  "ok": false,
  "reason": "clash",
  "message": "Jadwal bentrok dengan sesi lain."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil oleh `rescheduleSession(sessionId, meeting)` di `src/services/sessionServer/scheduleActions.ts` dari `AssistantSessionFormScreen`.

---

### 3.11 Endpoint Buat Sesi Pengganti (`createReplacementSession`)

- **Method & URL:** `POST /createReplacementSession`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "sessionId": "ses_pbd_a1_01",
  "startsAt": "2026-12-10T06:00:00.000Z",
  "endsAt": "2026-12-10T08:00:00.000Z",
  "labId": "lab_kom_1"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "sessionId": "ses_replacement_99"
  }
}
```

#### Contoh Response Gagal (`400 Bad Request` / `409 Conflict`)

```json
{
  "ok": false,
  "reason": "invalid-argument",
  "message": "Sesi pengganti harus dijadwalkan di masa depan."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil oleh `createReplacementSession(originalSessionId, meeting)` di `src/services/sessionServer/scheduleActions.ts`.

---

### 3.12 Endpoint Penempatan Praktikan ke Kelas (`placeStudents`)

- **Method & URL:** `POST /placeStudents`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON) — Mode Daftar Email/NIM

```json
{
  "classId": "cls_pbd_a1",
  "identifiers": [
    "24060123120001",
    "mahasiswa@students.undip.ac.id"
  ]
}
```

*(Atau Mode Kelas Kuliah + Angkatan: `{ "classId": "cls_pbd_a1", "studentClass": "A", "cohort": 2024 }`)*

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "placed": 1,
    "pending": 1,
    "invalid": []
  }
}
```

#### Contoh Response Gagal (`400 Bad Request`)

```json
{
  "ok": false,
  "reason": "invalid-argument",
  "message": "Isi minimal satu email atau NIM yang valid."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil melalui `placeStudents(classId, request)` di `src/services/sessionServer/enrollment.ts` dari `AssistantClassFormScreen` dan `labImportService.ts`.

---

### 3.13 Endpoint Klaim Penempatan Menunggu (`claimPlacements`)

- **Method & URL:** `POST /claimPlacements`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "classIds": ["cls_pbd_a1", "cls_jarkom_b2"]
  }
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil otomatis oleh `claimPendingPlacements()` di `src/state/AuthContext.tsx` saat praktikan selesai registrasi atau memilih peran `student`, sehingga penempatan menunggu di `pending_placements` langsung aktif ke roster kelas dan sesi terjadwal.

---

### 3.14 Endpoint Undang Asprak Massal (`inviteAssistants`)

- **Method & URL:** `POST /inviteAssistants`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "emails": [
    "asprak1@students.undip.ac.id",
    "asprak2@students.undip.ac.id"
  ]
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "invited": ["asprak1@students.undip.ac.id"],
    "alreadyInvited": 1,
    "invalid": []
  }
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil melalui `inviteAssistants(emails)` di `src/services/sessionServer/enrollment.ts` dari layar `AslabInviteAssistantsScreen`.

---

### 3.15 Endpoint Cari Praktikan via Email (`resolveStudentByEmail`)

- **Method & URL:** `POST /resolveStudentByEmail`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "email": "mahasiswa@students.undip.ac.id"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "uid": "uidPraktikan01",
    "displayName": "Andi Pratama",
    "nim": "24060123120001"
  }
}
```

#### Contoh Response Gagal (`404 Not Found`)

```json
{
  "ok": false,
  "reason": "not-found",
  "message": "Praktikan dengan email itu tidak ditemukan."
}
```

**Penjelasan:** Digunakan karena Firestore rules melarang query bebas ke koleksi `users` oleh klien.

---

### 3.16 Endpoint Impor / Simpan Laboratorium (`importLab`)

- **Method & URL:** `POST /importLab`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "input": {
    "name": "Lab Komputasi 1",
    "building": "Gedung E Lantai 2",
    "description": "Lab praktikum pemrograman dan basis data",
    "latitude": -7.051944,
    "longitude": 110.438056,
    "radiusMeters": 50,
    "isActive": true
  }
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "labId": "import_4a9f2d..."
  }
}
```

#### Contoh Response Gagal (`400 Bad Request`)

```json
{
  "ok": false,
  "reason": "invalid-argument",
  "message": "Data lab, koordinat, atau radius presensi tidak valid."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil per baris valid oleh `executeLabImport` di `src/services/firestore/labImportService.ts` pada layar `AslabLabImportScreen`.

---

### 3.17 Endpoint Hapus Laboratorium Secara Aman (`deleteLabSafely`)

- **Method & URL:** `POST /deleteLabSafely`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "labId": "lab_kom_1"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "ok": true
  }
}
```

#### Contoh Response Gagal (`409 Conflict`)

```json
{
  "ok": false,
  "reason": "lab_in_use",
  "message": "Lab masih tercatat pada sesi atau kelas. Nonaktifkan untuk menjaga riwayat."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil oleh `deleteLab(labId)` di `src/services/firestore/labService.ts`.

---

### 3.18 Endpoint Analitik Presensi Aslab (`getAslabAttendanceAnalytics`)

- **Method & URL:** `POST /getAslabAttendanceAnalytics`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "fromIso": "2026-11-25T00:00:00.000Z",
  "toIso": "2026-12-02T00:00:00.000Z"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "range": {
      "start": "2026-11-25T00:00:00.000Z",
      "end": "2026-12-02T00:00:00.000Z"
    },
    "totals": {
      "ontime": 42,
      "late": 5,
      "excused": 3,
      "absent": 2,
      "present": 47,
      "sessions": 4
    },
    "trend": [
      {
        "day": "2026-12-01",
        "ontime": 20,
        "late": 2,
        "excused": 1,
        "absent": 1,
        "present": 22
      }
    ],
    "labs": [
      {
        "labId": "lab_kom_1",
        "labName": "Lab Komputasi 1",
        "building": "Gedung E",
        "sessionCount": 2,
        "assistantIds": ["uidAsprak01"],
        "studentPreview": ["Andi Pratama", "Siti Rahmawati"],
        "totals": {
          "ontime": 22,
          "late": 3,
          "excused": 1,
          "absent": 0,
          "present": 25
        },
        "sessions": []
      }
    ]
  }
}
```

#### Contoh Response Gagal (`400 Bad Request`)

```json
{
  "ok": false,
  "reason": "invalid-argument",
  "message": "Rentang periode tidak valid."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil oleh `fetchAslabAttendanceAnalytics(fromIso, toIso)` di `src/services/sessionServer/aslabAnalytics.ts` untuk merender grafik dan kartu per lab di `AslabAttendanceScreen`.

---

### 3.19 Endpoint Roster Presensi Aslab (`getAslabAttendanceRoster`)

- **Method & URL:** `POST /getAslabAttendanceRoster`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "sessionId": "ses_pbd_a1_01"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "session": {
      "id": "ses_pbd_a1_01",
      "courseName": "Pemrograman Basis Data",
      "groupName": "Kelompok A1",
      "lab": "Lab Komputasi 1",
      "startsAt": "2026-12-01T01:00:00.000Z",
      "endsAt": "2026-12-01T03:00:00.000Z",
      "status": "closed"
    },
    "entries": [
      {
        "studentId": "uidPraktikan01",
        "studentName": "Andi Pratama",
        "studentNim": "24060123120001",
        "status": "present",
        "checkedInAt": "2026-12-01T01:03:10.000Z",
        "punctuality": "ontime",
        "minutesLate": 0,
        "leaveStatus": null,
        "leaveReason": null
      }
    ],
    "summary": {
      "total": 1,
      "presentCount": 1,
      "ontimeCount": 1,
      "lateCount": 0,
      "excusedCount": 0,
      "absentCount": 0
    }
  }
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil oleh `fetchAslabAttendanceRoster(sessionId)` di `AslabAttendanceRosterScreen` saat Aslab melakukan drill-down dari kartu analitik.

---

### 3.20 Endpoint Checkout Pembayaran Denda (`createFineCheckout`)

- **Method & URL:** `POST /createFineCheckout`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "fineId": "fine_ses_pbd_a1_01_uidPraktikan01"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "ok": true,
    "orderId": "fine_mx8fkqjz_c93a6f58a9b0cb9e8eea8217",
    "redirectUrl": "https://app.sandbox.midtrans.com/snap/v4/redirection/abc123"
  }
}
```

**Penjelasan Atribut:**

- `orderId` dibuat oleh worker (`midtransOrderId`) dan selalu ≤50 karakter karena Midtrans menolak `transaction_details.order_id` yang lebih panjang. ID `fineId` lengkap tidak dipakai langsung sebagai `order_id`.
- `payment_transactions/{orderId}` menyimpan `fineId`, `studentId`, `amount`, `status` (`pending`/`success`/`failed`), `snapRedirectUrl`, `midtransTransactionId`, `paymentType`, dan `failureReason`. `fines/{fineId}.paymentOrderId` menunjuk order aktif.
- Bila denda masih punya order `pending` dengan halaman Snap yang belum kedaluwarsa (60 menit), worker mengembalikan `orderId` dan `redirectUrl` yang sama, sehingga ketuk ganda tidak membuat transaksi baru.
- Bila halaman Snap sudah kedaluwarsa atau belum sempat dibuat, worker memverifikasi order lama ke Midtrans terlebih dahulu, lalu memutuskan apakah perlu order baru.

#### Contoh Response Gagal (`409 Conflict` / `403 Forbidden`)

```json
{
  "ok": false,
  "reason": "failed-precondition",
  "message": "Tagihan sudah dibayar."
}
```

Kemungkinan `reason` lain: `not-found`, `permission-denied` (bukan pemilik denda), `payment_failed` (Snap menolak permintaan; transaksi ditandai `failed` dan `paymentOrderId` dibersihkan sehingga bisa dicoba lagi).

**Penanganan di Aplikasi Mobile:** Dipanggil oleh `createFineCheckout(fineId)` di `src/services/firestore/paymentService.ts` dari `StudentFineDetailScreen`. Aplikasi membuka `redirectUrl` ke Midtrans Snap Sandbox, lalu selalu memanggil `/syncFinePayment` setelah browser ditutup.

---

### 3.21 Endpoint Sinkronisasi Status Pembayaran (`syncFinePayment`)

- **Method & URL:** `POST /syncFinePayment`
- **Headers:** `Content-Type: application/json` | `Accept: application/json` | `Authorization: Bearer <Firebase ID Token>`

#### Contoh Request Body (JSON)

```json
{
  "fineId": "fine_ses_pbd_a1_01_uidPraktikan01"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true,
  "data": {
    "ok": true,
    "fineStatus": "paid"
  }
}
```

**Penjelasan Atribut:** `fineStatus` adalah status denda setelah sinkronisasi (`unpaid`, `paid`, atau `waived`). Worker membaca `fines/{fineId}.paymentOrderId`, mengambil status resmi Midtrans, lalu menerapkan perubahan yang sama seperti webhook (idempoten). Respons ini hanya memicu pengecekan; tampilan tetap membaca `payment_transactions` dan `fines` lewat listener Firestore.

#### Contoh Response Gagal (`403 Forbidden` / `404 Not Found`)

```json
{
  "ok": false,
  "reason": "permission-denied",
  "message": "Bukan tagihan Anda."
}
```

**Penanganan di Aplikasi Mobile:** Dipanggil oleh `syncFinePayment(fineId)` di `src/services/firestore/paymentService.ts` dari `useFineCheckout` setiap kali pengguna kembali dari halaman Snap atau menekan tombol cek status. Ini menutup kasus webhook yang belum sampai (mis. server tunnel mati).

---

### 3.22 Endpoint Webhook Midtrans (`webhooks/midtrans`)

- **Method & URL:** `POST /webhooks/midtrans`
- **Pemanggil:** Midtrans Server-to-Server (bukan aplikasi mobile)
- **Headers:** `Content-Type: application/json`

#### Contoh Request Body (JSON dari Midtrans)

```json
{
  "order_id": "fine_mx8fkqjz_c93a6f58a9b0cb9e8eea8217",
  "status_code": "200",
  "gross_amount": "10000.00",
  "signature_key": "sha512(order_id + status_code + gross_amount + serverKey)",
  "transaction_status": "settlement",
  "transaction_id": "midtrans-1",
  "payment_type": "qris",
  "settlement_time": "2026-12-02T10:00:00.000Z"
}
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "ok": true
}
```

#### Contoh Response Gagal (`403 Forbidden`)

```json
{
  "ok": false,
  "reason": "invalid_signature"
}
```

**Mekanisme Backend:** Worker memverifikasi `signature_key` dengan SHA-512(`order_id` + `status_code` + `gross_amount` + ServerKey) secara timing-safe. Isi notifikasi tidak dipercaya: worker selalu mengambil status resmi dari Midtrans Status API (`GET /v2/{orderId}/status`) dan mencocokkan nominal. Perubahan `payment_transactions/{orderId}` dan `fines/{fineId}` diterapkan idempoten dalam satu transaksi Firestore: status tidak pernah turun dari `success`; denda yang sudah `waived` tidak berubah menjadi `paid` (transaksi ditandai `reconciliation: paid_after_waived`); pembayaran ganda ditandai `reconciliation: duplicate_payment`; transaksi gagal membersihkan `paymentOrderId` bila masih menunjuk order tersebut. Notifikasi `payment_success` / `payment_failed` dikirim langsung dari aksi server (kecuali pembatalan karena denda dibebaskan), bukan dari listener `payment_transactions`.
