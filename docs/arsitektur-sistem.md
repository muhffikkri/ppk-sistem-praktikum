# Dokumentasi Arsitektur dan Design Pattern Sistem

Dokumen ini menjelaskan arsitektur umum sistem, lapisan kode (*layered architecture*), serta *design pattern* yang diterapkan pada aplikasi mobile **PPK Sistem Praktikum** (Expo SDK 58 / React Native / TypeScript / Firebase).

---

## 1. Evaluasi Kesesuaian Arsitektur dengan Pola MVVM

Secara konsep dan praktik idiomatik di React Native, **arsitektur repositori ini sudah sesuai dengan pola MVVM (*Model–View–ViewModel*)** yang dipadukan dengan **Layered Architecture** dan **Feature-based Modularization**.

Pemetaan komponen repositori ke dalam pola MVVM:

| Komponen MVVM | Lokasi di Repositori | Tanggung Jawab |
| --- | --- | --- |
| **Model** | `src/domain/`, `src/services/`, `src/state/` | Entitas data, aturan bisnis murni (*pure functions*), normalisasi data Firestore, komunikasi API/HTTP, persistensi lokal (`AsyncStorage`), dan *shared reactive state* lintas layar. |
| **ViewModel** | `src/features/<feature>/use*.ts` (mis. `useLabMapsViewModel.ts`, `useCalendarViewModel.ts`, `useStudentLeaveViewModel.ts`, `useAslabDashboard.ts`, `useStudentCheckIn.ts`) | Custom React Hooks yang menghubungkan Model dengan View. Mengelola state UI (`loading`, `error`, filter, form), lifecycle listener `onSnapshot`, timer, sensor perangkat, serta mengekspos *state* siap-render dan *action handlers*. |
| **View** | `src/features/<feature>/*Screen.tsx`, komponen fitur, dan `src/shared/ui/` | Komponen UI deklaratif yang hanya bertugas merender tampilan berdasarkan output ViewModel dan meneruskan interaksi pengguna ke handler ViewModel. |

### Catatan Konsistensi MVVM

- **Yang sudah kuat**: Pemisahan tanggung jawab dijaga ketat oleh aturan lapisan (`features → state / services → domain`). Logika bisnis murni diisolasi di `src/domain/` tanpa ketergantungan React atau Firebase sehingga mudah diuji dengan unit test (`*.test.ts`).
- **Variasi pragmatis**: Penamaan hook ViewModel di `src/features/` belum seluruhnya memakai akhiran `*ViewModel.ts` (sebagian memakai `use*ViewModel.ts`, sebagian lainnya memakai `use<Feature>.ts`), meskipun peran arsitekturalnya sama. Beberapa layar sederhana juga membaca *Context* (`useAuth`) secara langsung tanpa hook ViewModel tersendiri.

---

## 2. Arsitektur Aplikasi

### 2.1 Arsitektur Umum Sistem

Aplikasi mobile berfungsi sebagai klien utama bagi Mahasiswa, Asisten Praktikum (Asprak), dan Asisten Lab (Aslab). Aplikasi berkomunikasi dengan penyimpanan lokal perangkat, layanan backend (Cloud Firestore, Firebase Auth, HTTP Server / Cloud Functions), serta layanan pihak ketiga dan sensor perangkat keras.

```text
+-----------------------------------------------------------------------------+
|                        Aplikasi Mobile (Expo / RN)                          |
|  [View: *Screen.tsx] <---> [ViewModel: use*Hooks] <---> [Model: Domain/Svc] |
+---------+---------------------------+---------------------------+-----------+
          |                           |                           |
          v                           v                           v
+-------------------+   +---------------------------+   +---------------------+
|   Local Storage   |   |   Backend & Database      |   |  Layanan Eksternal  |
|  (AsyncStorage)   |   |                           |   |  & Hardware Sensor  |
|                   |   | - Firebase Auth           |   |                     |
| - Auth session    |   | - Cloud Firestore (NoSQL) |   | - FCM / Expo Push   |
| - Push token      |   | - HTTP Action Server /    |   |   Notification      |
|   cache           |   |   Cloud Functions         |   | - React Native Maps |
| - Device ID       |   |   (Node.js)               |   | - Midtrans Sandbox  |
+-------------------+   +-------------+-------------+   |   (via Backend)     |
                                      |                 | - Sensor: Kamera    |
                                      v                 |   (QR) & GPS        |
                        +---------------------------+   +---------------------+
                        |  Database & Cloud Storage |
                        |  - Cloud Firestore        |
                        +---------------------------+
```

#### Penjelasan Blok Sistem

1. **Aplikasi Mobile (`src/`)**:
   - Dibangun dengan **Expo SDK 58**, **React Native 0.88**, **React 19** (dengan React Compiler aktif), dan **React Navigation** (`native-stack` + `DockTabs`).
2. **Local Storage (`@react-native-async-storage/async-storage`)**:
   - Menyimpan persistensi sesi login Firebase Auth di perangkat (`src/services/firebase.ts`).
   - Menyimpan cache Expo push token, status registrasi token, dan `deviceId` lokal (`src/services/firestore/notificationTokenService.ts`).
   - *(Catatan: repositori ini menggunakan `AsyncStorage`, bukan MMKV).*
3. **Backend API & Database**:
   - **Cloud Firestore & Firebase Auth**: Akses data real-time (`onSnapshot`) dan query terfilter langsung dari aplikasi melalui `src/services/firestore/` yang diamankan oleh `firestore.rules` dan `firestore.indexes.json`.
   - **HTTP Backend Server (`EXPO_PUBLIC_NOTIFICATION_SERVER_URL`) & Firebase Cloud Functions (`functions/index.cjs`)**: Menangani aksi sensitif yang memerlukan otorisasi server atau secret key (pembukaan/penutupan sesi otomatis, validasi QR presensi, pengiriman push notification, dan integrasi pembayaran denda). Klien memanggil endpoint HTTP menggunakan `fetch` dengan `Bearer <Firebase ID Token>` (`src/services/sessionServer/serverAction.ts`).
4. **Layanan Pihak Ketiga & Hardware Sensor**:
   - **Push Notification**: `expo-notifications` + Firebase Cloud Messaging (FCM) untuk notifikasi jadwal, presensi, perizinan, dan denda (`src/services/notifications/pushNotificationService.ts`).
   - **Peta**: `react-native-maps` (`MapView`) untuk pemetaan lokasi laboratorium dan pemilih koordinat geofence (`src/features/maps/LabMapsScreen.tsx`, `src/features/labs/LabLocationPickerModal.tsx`).
   - **Payment Gateway**: Midtrans Sandbox API yang dipanggil dari sisi server (`functions/index.cjs`) untuk transaksi pembayaran denda praktikum.
   - **Hardware Sensor Perangkat**:
     - **Kamera (`expo-camera`)**: Pemindaian kode QR presensi mahasiswa (`src/features/checkin/BarcodeScanScreen.tsx`).
     - **GPS / Lokasi (`expo-location`)**: Pengambilan koordinat akurasi tinggi saat check-in geofencing (`src/services/location/deviceLocationService.ts`) dan pelacakan lokasi pengguna di peta lab (`src/features/maps/useLabMapsViewModel.ts`).
     - **Haptics (`expo-haptics`)**: Umpan balik taktil saat interaksi UI/scan.

---

### 2.2 Arsitektur Lapisan (*Layered Architecture*)

Setiap berkas di dalam `src/` masuk ke satu lapisan dengan arah ketergantungan satu arah ke bawah:

```text
src/features/  (View & ViewModel hooks)
      │
      ├──► src/state/     (Global Contexts: Auth, Sessions, Attendance, Inbox)
      │
      ├──► src/services/  (Firestore, HTTP Server Action, Location, Notifications)
      │
      └──► src/domain/    (Pure TypeScript Business Rules & Types)
```

- **`src/app/`**: Konfigurasi root navigasi (`AppNavigator`, `DockTabs`, `navigation.ts`) berbasis React Navigation native-stack dengan *role-based screen registration* dan `lazyScreen`.
- **`src/features/<feature>/`**: Berisi layar (`*Screen.tsx`), ViewModel hooks (`use*.ts`), dan komponen khusus fitur.
- **`src/state/`**: Menyediakan React Context lintas layar (`AuthContext`, `AssistantSessionsContext`, `StudentAttendanceContext`, `NotificationInboxContext`) agar listener Firestore tidak dibuka berulang kali di setiap layar.
- **`src/services/`**: Satu-satunya lapisan yang berkomunikasi dengan Firebase SDK (`firebase/firestore`, `firebase/auth`), backend HTTP (`sessionServer`), sensor lokasi (`location`), dan notifikasi (`notifications`).
- **`src/domain/`**: Berisi fungsi murni (*pure functions*) untuk validasi, kalkulasi denda, aturan geofence, jendela sesi, serta tipe domain. Tidak mengimpor React maupun Firebase.
- **`src/shared/ui/`**: Komponen UI reusable berbasis token desain (`design.md` dan `src/theme/`).

---

## 3. Design Pattern yang Digunakan

1. **MVVM (*Model–View–ViewModel*) berbasis Custom Hooks**
   - *View* (`*Screen.tsx`) bersifat tipis dan deklaratif.
   - *ViewModel* (`useLabMapsViewModel`, `useStudentCheckIn`, `useAslabDashboard`, dll.) membungkus state lokal, efek samping, dan pemanggilan service.
2. **Service / Repository + Data Normalizer Pattern**
   - Seluruh operasi Firestore dipusatkan di `src/services/firestore/*` dan melewati `normalize.ts` agar lapisan atas selalu menerima tipe TypeScript yang terstruktur dan aman dari data mentah yang tidak konsisten.
   - Query `in` dipecah otomatis per 30 item melalui `batching.ts` (`chunkIds`).
3. **Pure Domain Rules Pattern**
   - Aturan bisnis kompleks (mis. `geofenceRules.ts`, `sessionWindow.ts`, `sessionQr.ts`, `fineRules.ts`, `leaveRules.ts`) dipisahkan menjadi fungsi murni di `src/domain/` dengan unit test pendamping (`*.test.ts`).
4. **Provider / Shared State Context Pattern**
   - State global yang dibutuhkan banyak layar dikelola melalui Context di `src/state/` untuk meminimalkan jumlah listener `onSnapshot` aktif dan menjaga penggunaan memori/JS thread tetap ringan di perangkat Android kelas menengah.
5. **Gateway / Server Action Adapter Pattern**
   - Panggilan ke backend HTTP dipusatkan di `callServerAction` (`src/services/sessionServer/serverAction.ts`) yang otomatis menyematkan Firebase ID Token, memetakan HTTP status, dan menstandarkan error melalui `SessionServerError`.
6. **Lazy Loading Screen Pattern**
   - Layar yang jarang dibuka dimuat menggunakan `lazyScreen` di `src/app/` untuk mempercepat waktu *startup* aplikasi.
