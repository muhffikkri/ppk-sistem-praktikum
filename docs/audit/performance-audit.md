# Audit Performa Aplikasi

- **Tanggal audit**: 2026-11-29
- **Jenis audit**: statis (inspeksi kode/config/aset repo) + observasi bundling dev yang diberikan user
- **Scope**: Expo SDK 58 / React Native app `ppk-mobile`
- **Catatan**: belum ada profiling runtime production build pada device fisik. Temuan runtime perlu divalidasi dengan pengukuran di device mid-range Android.

## Observasi performa saat ini (Metro bundling, dev Android)

Data berikut adalah waktu bundling Metro yang dilaporkan saat pengembangan, **bukan** cold start/end-user startup time.

| Bundle | Waktu | Modul | Catatan |
|---|---:|---:|---|
| `index.ts` | 2003 ms | 1750 | Entry bundle awal; paling besar. |
| `src/app/CalendarScreen.tsx` | 501 ms | 1296 | Lazy screen, masih memuat modul cukup banyak. |
| `src/features/checkin/BarcodeScanScreen.tsx` | 372 ms | 1300 | Lazy screen; modul tinggi, kemungkinan terkait kamera/barcode/deps. |
| `src/app/NotificationsScreen.tsx` | 361 ms | 1277 | Lazy screen. |
| `src/app/ProfileEditScreen.tsx` | 272 ms | 1120 | Lazy screen. |
| `src/features/assistant/AssistantSessionFormScreen.tsx` | 588 ms | 1207 | Lazy screen; modul tinggi untuk form sesi. |

**Interpretasi awal**
- `lazyScreen` membantu menunda beban screen sekunder, tetapi beberapa lazy screen masih berukuran 1100-1300 modul. Perlu cek dependency graph per screen.
- `index.ts` 1750 modul/2 detik di dev wajar untuk dicek, tapi baseline production/TTI tetap perlu diukur terpisah.
- Ukur ulang dengan build production/profiling release-like karena Metro dev bundling tidak merepresentasikan performa user.

## Ringkasan temuan

| Area | Status | Temuan utama |
|---|---|---|
| Startup/lazy load | Baik | React Compiler aktif; banyak screen sekunder pakai `lazyScreen`. |
| UI/render | Cukup baik, ada risiko | Ada `ScreenList` virtualized; masih banyak `.map()` di screen yang berpotensi tumbuh. |
| Data/listener | Baik secara pola | Banyak `onSnapshot` mengembalikan unsubscribe; perlu audit runtime reopen/over-fetch. |
| Ukuran app | Risiko sedang | R8/resource shrinking release dimatikan; aset ikon besar; belum ada size budget. |
| Observability | Kurang | Tidak ada SDK crash/performance monitoring; belum ada pencatatan metrik historis. |

## Temuan detail

### 1. Startup dan bundling

**Positif**
- `app.json` mengaktifkan `experiments.reactCompiler: true`.
- `src/app/lazyScreen.tsx` memakai `React.lazy` + `Suspense` fallback `SkeletonList`.
- `src/app/AppNavigator.tsx` melazy-load screen sekunder: check-in, leave, fines, lab management, calendar, profile edit, notifications, maps, barcode scan, dll.
- Font dibatasi ke 8 file yang dipakai di `src/theme/fonts.ts`; `App.tsx` menahan splash sampai font siap.
- Formatter `Intl` dibuat module-level: `src/shared/format/date.ts`, `src/features/fines/fineFormat.ts`, `src/features/notifications/formatNotificationTime.ts`.

**Risiko / tindak lanjut**
- Belum ada script analisis bundle/size budget di `package.json`.
- `expo-dev-client` ada di `dependencies`; pastikan artefak production tidak terdampak.
- `firebase@^13.2.0` adalah dependency besar; audit import modular/tree-shaking.
- Lazy screen dengan 1100-1300 modul perlu dianalisis dependency graph-nya.

### 2. Rendering dan UI

**Positif**
- `src/shared/ui/ScreenList.tsx` menggunakan `FlatList`, `initialNumToRender`, `maxToRenderPerBatch`, `windowSize`, `removeClippedSubviews` (Android), `keyExtractor`.
- `ScreenList` dipakai oleh: `StudentAttendanceHistoryScreen`, `AssistantAttendanceRosterScreen`, `AssistantAllSessionsScreen`, `AssistantAllAttendanceScreen`, `StudentPaymentHistoryScreen`, `StudentFineListScreen`.
- `AssistantSessionQrScreen` polling 15 detik dengan cleanup `clearInterval`.
- `useMinuteClock` tick per menit, sesuai pedoman AGENTS.
- `BarcodeScanScreen` menunda kamera sampai transisi siap (`useTransitionReady`).

**Risiko / tindak lanjut**
- Banyak `.map()` di screen; perlu review mana yang datanya bisa tumbuh dan harus dimigrasi ke `ScreenList/FlatList`. Contoh file dengan jumlah `.map()` tinggi: `src/features/labs/AslabLabImportScreen.tsx`, `src/features/dashboard/AslabHome.tsx`, `src/features/student/StudentScheduleScreen.tsx`, `src/features/assistant/AssistantSessionFormScreen.tsx`.
- `ScreenList` memiliki batch reveal custom (`setTimeout` 100ms + `slice`) di atas virtualisasi FlatList; data sumber tetap berada di memori. Evaluasi untuk dataset besar.
- `LandingScreen` memakai `ScrollView` untuk konten statis; masih dapat diterima.

### 3. Data, listener, dan jaringan

**Positif**
- Banyak listener `onSnapshot` mengembalikan unsubscribe. Contoh: `AuthContext` cleanup auth + profile; service Firestore di `src/services/firestore/*` banyak mengembalikan unsubscribe.
- Ada util batching/chunking (`src/services/firestore/batching.ts`) dan test terkait.
- `firestore.indexes.json` ada; AGENTS mewajibkan index untuk query komposit baru.

**Risiko / tindak lanjut**
- Perlu profiling runtime: pastikan listener tidak reopen saat rerender, query tidak over-fetch, dan subscription mahal tidak aktif saat tab tidak terlihat.
- Pastikan polling QR/token tidak berjalan saat app background bila tidak diperlukan.
- Cek screen dengan banyak data Firestore agar pakai query sempit (`where`, range tanggal, `limit`, pagination).

### 4. Ukuran aplikasi, aset, dan build

**Temuan**
- `app.config.js` menonaktifkan `enableMinifyInReleaseBuilds` dan `enableShrinkResourcesInReleaseBuilds` karena masalah R8 stripping JNI binding `react-native-worklets/reanimated`. Ini berpotensi menaikkan ukuran Android release.
- Profile preview diset sebagai universal APK 2 ABI (`arm64-v8a`, `armeabi-v7a`) - baik untuk testing internal, bukan acuan ukuran produksi.
- Aset besar: `assets/icon.png` ~384.3 KB, `assets/android-icon-foreground.png` ~76.9 KB. Perlu kompresi/optimasi.
- Belum ada size budget CI atau pencatatan ukuran AAB/IPA per rilis.
- Dependency native berat (`react-native-maps`, `expo-camera`, `expo-location`, `firebase`, `reanimated`) wajar, tetapi perlu dipantau.

### 5. Observability dan pencatatan metrik

**Temuan**
- `package.json` tidak memiliki SDK crash/performance monitoring (Sentry, Firebase Crashlytics, Firebase Performance, dsb.).
- Logging produksi minim; hanya beberapa `console.warn` dev-gated.
- Belum ada dashboard/baseline metrik p50/p95 startup, crash-free, ANR, jank, atau ukuran rilis.

## Rekomendasi prioritas

| Prioritas | Aksi | Dampak | Bukti/target file |
|---|---|---|---|
| P1 | Tambah crash + performance monitoring | Bisa mencatat regresi produksi | `package.json`, `App.tsx`, setup service monitoring |
| P1 | Investigasi keep rules agar R8/resource shrinking bisa aktif lagi | Potensi turunkan ukuran Android | `app.config.js` |
| P1 | Buat baseline pengukuran runtime | Data nyata startup/jank/memori | build dev/prod di device mid-range |
| P2 | Audit screen `.map()` untuk data besar | Kurangi beban render/JS thread | screen dengan `.map()` tinggi |
| P2 | Optimasi aset ikon besar | Kurangi ukuran paket | `assets/icon.png`, `assets/android-icon-foreground.png` |
| P2 | Tambah size budget & bundle analysis | Cegah regresi ukuran | `package.json`, CI/EAS workflow |

## Aplikasi/web/platform untuk testing performa dan pencatatan

| Tool / Platform | Platform target | Metrik utama | Kapan dipakai | Cara mencatat hasil |
|---|---|---|---|---|
| **Android Studio Profiler** | Android dev/profiling | CPU, memori, network, energy | Saat investigasi lokal | Simpan capture/trace, catat device, build, skenario, commit. |
| **Perfetto** | Android | Frame timing, jank, system trace | Saat scroll/animasi/startup bermasalah | Export trace `.perfetto-trace`, lampirkan ke issue/PR. |
| **`adb shell dumpsys gfxinfo framestats`** | Android | Frame stats/jank | Cek cepat UI jank | Simpan output teks ke file log per skenario. |
| **Android Macrobenchmark** | Android | Cold/warm startup, frame timing | Baseline/regresi otomatis | Simpan hasil benchmark JSON/CSV di CI artefak. |
| **Flashlight (`@perf-profiler/profiler`)** | React Native Android | FPS, CPU, RAM, thread, performance score | Regresi performa RN | Jalankan skenario terukur; simpan report JSON/HTML. |
| **Maestro** | Android/iOS flow automation | Skenario E2E berulang | Menstandarkan skenario ukur | Simpan script flow + log run; gabungkan dengan Flashlight/Profiler. |
| **Xcode Instruments** | iOS | Time Profiler, Allocations, Leaks, Energy, Hangs | Profiling iOS | Export `.trace`, rekap metrik utama per build. |
| **Firebase Performance Monitoring** | Android/iOS produksi | App start, screen traces, network traces, custom traces | Monitoring real user | Dashboard Firebase; rekap p50/p90/p95 per versi. |
| **Firebase Crashlytics** | Android/iOS produksi | Crash-free users/sessions, ANR, stack trace | Stabilitas rilis | Dashboard Firebase; bandingkan antar release. |
| **Sentry** | RN/Android/iOS | Crashes, errors, slow/frozen frames, release health | Stabilitas + performa RN | Dashboard Sentry; tag release/commit/environment. |
| **EAS Build / Expo dashboard** | Build Expo | Artefak build, status, distribusi | Tracking build rilis | Simpan URL build, profile, ukuran artefak, commit. |
| **Google Play Console (Android vitals)** | Android produksi | Crash, ANR, startup, rendering, download size | Setelah rilis Play | Rekap metrik per versi di spreadsheet/doc audit. |
| **App Store Connect / TestFlight** | iOS produksi/test | Crashes, hangs, energy, adoption | Setelah rilis/test iOS | Rekap metrik per versi/build. |

## Template pencatatan pengukuran

Gunakan tabel ini untuk setiap sesi ukur:

| Tanggal | Commit/build | Device | OS | Skenario | Metrik | Hasil | Baseline | Catatan |
|---|---|---|---|---|---|---|---|---|
| YYYY-MM-DD | `abc123` / EAS build URL | Contoh: Redmi Note / Pixel | Android 14 | Cold start ke Home | Time to Interactive | - | - | - |
| YYYY-MM-DD | `abc123` | Device | OS | Scroll riwayat presensi | FPS/jank | - | - | - |
| YYYY-MM-DD | `abc123` | Device | OS | Buka BarcodeScan | Waktu siap kamera | - | - | - |

## Rencana pengukuran yang disarankan

1. **Buat baseline dev/prod-like**: ukur cold start, navigasi tab, buka screen berat (Calendar, Notifications, BarcodeScan, AssistantSessionForm), scroll list panjang.
2. **Standarkan skenario**: pakai Maestro untuk flow yang sama pada device yang sama.
3. **Kumpulkan metrik runtime**: Flashlight/Perfetto/Android Studio Profiler untuk lokal; Firebase Performance/Sentry untuk rilis.
4. **Catat ukuran rilis**: simpan ukuran AAB, download size Play Console, dan delta antar versi.
5. **Ulangi tiap perubahan performa/ukuran**: bandingkan dengan baseline sebelum merge.

## Batasan audit

- Audit ini tidak menjalankan app pada device/emulator.
- Angka bundling Metro berasal dari laporan dev user dan bukan metrik UX produksi.
- Temuan prioritas didasarkan pada bukti statis di repo; validasi akhir tetap perlu profiling runtime.
