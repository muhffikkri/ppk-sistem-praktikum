# Design — PPK Mobile (LabPresensi)

**Source of truth:** the raw sticker sheet lives in
[`spec/design-sticker-sheet.md`](spec/design-sticker-sheet.md)
(LabPresensi v1.2, "Sebenza" visual language). The dashboard HTML supplied
for the current build (`data-purpose="brand-header"` / `MainHeader`) is the
authoritative reference for **root chrome** (top bar + dock) and supersedes
the older sticker-sheet header. This file is the human + agent-readable
reference: every token, component, and screen convention below is derived
from those sources. If either source changes, update this document and
`src/theme/tokens.ts` together.

When an agentic AI works on this repo, read **this file first**. Do not
invent colors, radii, spacing, or type styles — pull them from the tokens
defined here and from `src/theme/tokens.ts`.

---

## Prinsip

- **Status mudah dipahami:** sesi Terjadwal / Terbuka / Tertutup memakai
  label teks konsisten; warna hanya penguat.
- **Aksi sesuai konteks:** tombol presensi hanya aktif untuk sesi terbuka;
  kontrol buka/tutup hanya tersedia untuk role asisten.
- **Fokus satu tugas:** jadwal = titik masuk; detail sesi = aksi + info.
- **Chrome minimum:** top bar hanya untuk halaman utama/navbar; halaman
  dengan tombol back hanya menampil tombol back (tanpa judul/header bar).
- **Responsif:** satu kolom nyaman disentuh; konten memanjang discroll.
- **Feedback langsung:** aksi → banner konfirmasi + state diperbarui dari
  Firestore (listener realtime).
- **Konten jujur:** setiap angka, nama, lokasi, dan status berasal dari data
  Firestore atau label UI statis. Tidak ada metrik, nama, atau fitur
  karangan (QR, beacon, geofence, tukar shift, modul materi) — lihat
  batas fitur di [`docs/sprint-2-prd.md`](docs/sprint-2-prd.md).

## Navigasi

```text
Landing
├── Masuk (email/password) ─┐
├── Masuk dengan Google ────┼─→ Pilih peran (sekali, akun baru) ─→ App
└── Daftar ─────────────────┘

App (BottomDock: Beranda · Jadwal · [Izin] · Presensi · Akun)
├── Praktikan
│   ├── Jadwal → Detail sesi → Presensi / Ajukan izin
│   ├── Riwayat kehadiran
│   └── Izin saya
├── Asisten
│   ├── Kelas → Form kelas / peserta
│   ├── Jadwal → Detail sesi → Buka/Tutup sesi → Rekap kehadiran
│   └── Pemeriksaan izin
└── Aslab (Beranda = dashboard lab)
    ├── Ringkasan lab & praktikan · status per lab → Form lab
    ├── Pintasan: Kelola lab · Distribusi · Impor data · Peta lab
    └── Rekap periode (Hari/Minggu/Bulan) → riwayat kegiatan & keuangan denda
```

Beranda Aslab (`AslabHome`) adalah halaman root dengan `RootTopBar`. Semua
angka berasal dari `labs`, `classes`, `sessions`, dan `fines` dalam
`managedCourseIds`; pemasukan hanya dari tagihan `paid` yang diverifikasi
backend. Pintasan beranda memakai `QuickActionGrid` bersama.

Autentikasi memakai Firebase Auth; peran disimpan di profil Firestore dan
tidak bisa diganti sendiri oleh pengguna. FAB tengah dock membuka layar izin
sesuai peran — tidak ada aksi QR. Untuk praktikan, FAB scanner presensi
(`BarcodeScan` dengan `fromDock: true`) dianggap halaman utama: memakai
`AppTopBar`. Rute `BarcodeScan` yang dibuka dari detail sesi memakai
`BackButton` saja.

---

## Design Tokens (dari sticker sheet)

### Font

| Token      | Family               | Kegunaan                         |
| ---------- | -------------------- | -------------------------------- |
| display    | `Fraunces` (serif)   | Judul, angka hero, headline      |
| sans       | `Plus Jakarta Sans`  | Body UI, label, caption          |
| brandTitle | `Plus Jakarta Sans`  | Nama produk di root top bar (18) |

Fraunces memakai letter-spacing negatif (editorial):
`display` `-0.03em`, `subtitle` `-0.02em`.

**Pemuatan font:** paket `@expo-google-fonts/fraunces` dan
`@expo-google-fonts/plus-jakarta-sans`, dimuat oleh `useFonts` di `App.tsx`
(daftar file di `src/theme/fonts.ts`) sebelum render pertama; splash
ditahan dengan `expo-splash-screen`. Cara ini berjalan di Expo Go maupun
development build.

**Satu family per berat.** Android tidak memilih berat dari `fontWeight`
untuk font custom, jadi token memakai nama family per berat dan **tidak**
memakai `fontWeight`:

| Token `fontFamily` | Family terdaftar              |
| ------------------ | ----------------------------- |
| `display`          | `Fraunces_400Regular`         |
| `displayItalic`    | `Fraunces_400Regular_Italic`  |
| `displaySemibold`  | `Fraunces_600SemiBold`        |
| `displayBold`      | `Fraunces_700Bold`            |
| `sans`             | `PlusJakartaSans_400Regular`  |
| `sansMedium`       | `PlusJakartaSans_500Medium`   |
| `sansSemibold`     | `PlusJakartaSans_600SemiBold` |
| `sansBold`         | `PlusJakartaSans_700Bold`     |

Layar tidak menulis `fontFamily`/`fontSize`/`fontWeight` sendiri — pakai
primitif `Text` (`variant` = nama token tipografi, `tone` = warna).

### Ikon

`@expo/vector-icons` → **Ionicons** (sticker sheet memakai Phosphor sebagai
referensi web; padanannya di app adalah Ionicons). Varian `-outline` untuk
keadaan pasif, solid untuk aktif. Jangan pakai glyph unicode/emoji
sebagai ikon.

### Warna (Sebenza violet family)

| Token           | Hex       | Keterangan                              |
| --------------- | --------- | --------------------------------------- |
| `violet`        | `#5B3BE8` | Primary: tombol, link, aksen, aktif     |
| `violetDark`    | `#482CD4` | Hover/pressed dari violet                |
| `violetLight`   | `#7356F5` | Aksen sekunder terang                   |
| `lime`          | `#D3F36B` | Aksen high-visibility, highlight        |
| `limeHover`     | `#A3E635` | Hover/pressed dari lime                 |
| `lavender`      | `#EDE7FF` | Tint lembut, border logo tile           |
| `lavenderSubtle`| `#F3EEFF` | Tint sangat lembut, fill logo tile      |
| `pink`          | `#FFC2D9` | Aksen dekoratif, tint "late/warning"    |
| `ink`           | `#161522` | Teks utama, permukaan gelap, bottom dock |
| `inkMuted`      | `#64748B` | Teks sekunder, caption                  |
| `inkSubtle`     | `#9A95A8` | Placeholder / disabled text             |
| `surface`       | `#F8F7FD` | Canvas aplikasi (latar layar)          |
| `panel`         | `#FFFFFF` | Kartu, input, modal (permukaan putih)   |
| `border`        | `#E8E5F3` | Garis tepi utama                        |
| `borderSubtle`  | `#F0EDF7` | Garis tepi halus / divider              |
| `pinkInk`       | `#8A0F41` | Teks di atas `pink` (badge late/izin)   |

### Warna di atas permukaan gelap & overlay

| Token         | Nilai                    | Untuk                                   |
| ------------- | ------------------------ | --------------------------------------- |
| `onPrimary`   | `#FFFFFF`                | Teks/ikon utama di atas `violet`/`ink`  |
| `onInkMuted`  | `rgba(255,255,255,0.7)`  | Teks sekunder di atas `violet`/`ink`    |
| `onInkSubtle` | `rgba(255,255,255,0.08)` | Tint panel/metrik di atas `ink` (white/5–10) |
| `scrim`       | `rgba(23,20,31,0.45)`    | Backdrop sheet/modal                    |

### Warna semantik

| Token         | Hex       | Untuk                        |
| ------------- | --------- | --------------------------- |
| `success`     | `#22C55E` | Tercapai / valid            |
| `successSoft` | `#F0FDF4` | Latar banner sukses         |
| `successBorder` | `#BBF7D0` | Tepi banner sukses          |
| `successInk`  | `#15803D` | Teks sukses                 |
| `danger`      | `#EF4444` | Error / destructive         |
| `dangerSoft`  | `#FEF2F2` | Latar banner error         |
| `dangerBorder`| `#FCA5A5` | Tepi banner error          |
| `dangerInk`   | `#DC2626` | Teks error                  |
| `onSite`      | `#166534` | GPS on-site chip            |
| `onSiteSoft`  | `#DCFCE7` | Latar on-site chip          |
| `onSiteBorder`| `#86EFAC` | Tepi on-site chip           |

### Spacing (px)

`4 / 8 / 12 / 16 / 20 / 24 / 32 / 40`
(`xs sm md lg xl 2xl 3xl 4xl`)

### Radius (px) — skala sticker sheet

| Token | Nilai | Umumnya untuk              |
| ----- | ----- | ------------------------- |
| `sm`  | 8     | chip kecil                |
| `md`  | 12    | tombol kecil, badge       |
| `lg`  | 16    | input, panel kecil        |
| `2xl` | 18    | tombol, card kecil        |
| `3xl` | 24    | card, section block       |
| `4xl` | 32    | hero card, container besar |
| `full`| 999   | pill / badge              |

### Shadow

| Token      | CSS (referensi)                                        |
| ---------- | ------------------------------------------------------ |
| `subtle`   | `0 4px 20px -2px rgba(23,20,31,.05)`                  |
| `elevated` | `0 12px 32px -4px rgba(22,21,34,.08)`  (soft, tanpa glow) |
| `pressed`  | `0 2px 10px rgba(0,0,0,.04), elevation 2` (saat ditekan) |
| `card`     | `0 2px 10px rgba(0,0,0,.02), 0 0 1px rgba(0,0,0,.06)` |

Bayangan saat ditekan hanya memperkuat `card`/`elevated` lewat
`usePressShadow`; kontur tetap mengikuti `borderRadius` elemen
(`Card` 3xl, `Button` 2xl, `IconButton` circle full), bukan kotak pembungkus.

### Type scale (px)

| Token           | Font       | Ukuran | Line-height | Berat      | Kegunaan            |
| --------------- | ---------- | -----: | ----------: | ---------- | ------------------- |
| `display`       | Fraunces   |   28   |      34     | 700        | Headline halaman    |
| `displayAccent` | Fraunces   |   28   |      34     | 400 italic | Potongan judul beraksen (maks. 1× per layar) |
| `displayHero`   | Fraunces   |   30   |      36     | 400        | Waktu hero "08:00"  |
| `title`         | Fraunces   |   24   |      30     | 600        | Judul kartu/section |
| `subtitle`      | Fraunces   |   18   |      26     | 400        | Judul kartu konten  |
| `body`          | Sans       |   14   |      20     | 400        | Body text           |
| `bodyStrong`    | Sans       |   14   |      20     | 600        | Body emphasized     |
| `brandTitle`    | Sans       |   18   |      22     | 700        | "LabPresensi" di top bar |
| `label`         | Sans       |   13   |      18     | 500        | Label form/row      |
| `caption`       | Sans       |   12   |      16     | 400        | Caption, hint       |
| `captionStrong` | Sans       |   12   |      16     | 600        | Badge, label tab    |
| `overline`      | Sans       |   10   |      14     | 700        | Eyebrow, spec label |

`overline` & eyebrow selalu UPPERCASE + letter-spacing `0.08em` (sudah
termasuk di token). Caption 12px (bukan 11) agar tetap terbaca di Android.
Italic hanya lewat `displayAccent`, jangan `fontStyle: 'italic'` lokal.

---

## Komponen (mirror sticker sheet sections)

Nama komponen di `src/shared/ui/` cocok dengan section di sticker sheet.

### Card — Section 05 (hero + shift blocks)

Variants:

| Variant     | Latar                | Border / Shadow          |
| ----------- | -------------------- | ------------------------ |
| `panel`     | `panel` (putih)      | `border` + `shadow.card` |
| `surface`   | `surface` (canvas)   | `border`                 |
| `heroViolet`| `violet`             | `shadow.elevated`       |
| `heroInk`   | `ink`                | `shadow.elevated`       |
| `lavender`  | `lavender`           | `border = lavender`     |
| `pink`      | `pink`               | `border = pink`         |

Radius default `3xl` (24). Inner padding 16, gap vertikal 8.
Sub-primitif: `CardContent` (padding + rhythm), `CardHeader` (judul +
trailing slot), `CardOverline` (eyebrow di atas judul).

### Button — Section 02

Min-height 48, radius `2xl` (18), padding horizontal 24.

| Variant       | Latar              | Teks          | Pressed        |
| ------------- | ----------------- | ------------- | -------------- |
| `primary`     | `violet`          | putih         | `violetDark`   |
| `accent`      | `lime`            | `ink`         | `limeHover`    |
| `soft`        | `lavender`        | `violet`      | `lavenderSubtle`|
| `outline`     | `panel` + `border`| `ink`         | `surface`      |
| `destructive` | `dangerSoft`      | `dangerInk`   | `dangerBorder` |

Ukuran `size`: `md` (default, min-height 48, padding 24) dan `sm`
(min-height 40, padding 16) untuk aksi di dalam kartu/banner. Label
`bodyStrong` (`sm`: `label`), selalu satu baris. Ikon hanya lewat prop
`icon` (nama Ionicons) — tidak ada glyph unicode. Loading:
`ActivityIndicator` + label tetap tampil.
Semua tombol wajib `accessibilityRole="button"`.

### IconButton — Section 02 (icon states)

40×40 (hit-slop sampai 44), radius `lg`, ikon Ionicons 20.
Variant `outline` (default, panel + `border`), `soft` (lavender, ikon
violet), `ghost` (tanpa latar, dipakai `BackButton`), dan `circle`
(rounded-full, panel + `border` + `shadow.card`, khusus shortcut root
top bar). `accessibilityLabel` **wajib** secara tipe — ikon tidak punya
teks untuk dibacakan.

### Chrome: `AppTopBar` (root/navbar) + `BackButton` (pushed)

**Root top bar — `AppTopBar` / `RootTopBar`.** Hanya untuk halaman utama
yang berada di navbar: Beranda, Jadwal, Presensi/Riwayat, Akun, Kalender,
dan `BarcodeScan` yang dibuka dari FAB dock (`fromDock: true`). Mengikuti
HTML referensi `data-purpose="brand-header"`:

- latar `surface`, padding atas 8 / bawah 12 / horizontal 20, **tanpa**
  garis bawah dan **tanpa** tombol back;
- logo tile 40×40, radius 16, fill `lavenderSubtle`, border 1 `lavender`,
  glyph Ionicons 20 `violet` (padanan `graduation-cap` → `school-outline`);
- teks: `brandTitle` 18/700 ("LabPresensi") + `overline` violet
  ("Portal Asisten" / "Portal Praktikan"), gap 4;
- aksi kanan: tiga `IconButton variant="circle"` 40×40 — peta, notifikasi
  (dot merah bila belum dibaca), profil. `RootTopBar` menyusun semua ini.

**Pushed screens — `BackButton`.** Login, register, pilih peran, detail
sesi, form, rekap, Notifications, LabMaps, scanner dari detail: `BackButton`
(ghost `chevron-back`, label "Kembali" / "Tutup") adalah satu-satunya bar.
Tidak ada `AppTopBar` maupun native header (`headerShown: false`). `TopBar`
lama sudah dihapus — jangan dibuat lagi. Form yang memerlukan judul halaman
boleh memakai `Header` ringkas tepat di bawah `BackButton` (mis. "Ajukan
izin"); judul/info lain tetap disampaikan oleh konten halaman (`Card`,
`EmptyState`, `ErrorState`, `SectionHeader`).

`Header` dengan `eyebrow`/`accent` hanya dipakai pada halaman root/navbar yang
memang perlu judul editorial (mis. sapaan Beranda, "Profil", "Jadwal hari
ini"). Pada pushed form, `Header` cukup `title` (+ `description` opsional).

### Header

`eyebrow` (overline violet, opsional) + `title` (`display`) +
`accent` (opsional, potongan judul `displayAccent` italic violet —
maks. 1× per layar, hanya judul halaman utama) + `description` (body
muted). `dark` mengganti semua baris ke `onPrimary` / `onInkMuted`.

### SectionHeader

`label` muted di kiri + aksi teks kecil opsional di kanan
(`captionStrong` violet, mis. "Lihat semua"). Untuk pengurutan, pakai
`sortLabel`/`onSort`: tombol ikon `swap-vertical-outline` (`IconButton`
ghost) tanpa teks, dengan `accessibilityLabel` yang menyebut urutan
saat ini. Dipakai antar section, bukan di setiap kartu.

### Form controls — Section 03

- **Input floating pill (`TextField`):** panel putih, radius `2xl`,
  padding 12. Label kecil uppercase (`overline`) di dalam field.
  Focused → border 2px `violet` + `shadow.subtle` (label ikut violet).
  Error → border `danger` + latar `dangerSoft` + pesan `caption`
  danger di bawah; `hint` (caption muted) tampil bila tidak ada error.
  Props: `label`, `error?`, `hint?`, `rightAccessory?` (mis.
  `IconButton` lihat password), plus prop `TextInput` (`value`,
  `onChangeText`, `secureTextEntry`, `multiline`, …).
- **Autofill kredensial login:** pakai `autoComplete="username"` pada
  email + `autoComplete="current-password"` pada password, keduanya
  `importantForAutofill="yes"`, `autoCorrect={false}`,
  `autoCapitalize="none"`. Jangan set `textContentType` bersamaan —
  field itu menang dan mengabaikan `autoComplete` lintas platform
  (React Native TextInput docs). `returnKeyType`: `next` lalu `done`.
- **Search bar:** `surface` + `border`, radius `2xl`, ikon kaca + shortcut ⌘K.
- **Dropdown:** panel + `border`, label kecil atas + nilai bold bawah.
- **Segmented switch:** container `surface`, item aktif `ink` (teks putih),
  item pasif `inkMuted`. Radius container `2xl`, item `lg`.

### Status chips / badges — Section 04

Pill radius `full`, padding horizontal 12 / vertikal 6,
font `caption` (11–12px) bold, gap 6px dari dot bila ada.

| Tone       | Latar        | Teks            |
| ---------- | ----------- | --------------- |
| `lime`     | `lime`      | `ink`           |
| `pink`     | `pink`      | `#8A0F41`       |
| `lavender` | `lavender`  | `violet`        |
| `ink`      | `ink`       | `panel`         |
| `violet`   | `violet`    | `panel` (+dot lime, bisa pulsing)|
| `neutral`  | `surface` + `border` | `inkMuted` |
| `success`  | `onSiteSoft` + `onSiteBorder` | `onSite` |
| `danger`   | `dangerSoft` + `dangerBorder` | `dangerInk` |

Status sesi legacy (Terjadwal/Terbuka/Tertutup) dipetakan oleh
`LegacyStatusBadge`: scheduled→`lavender`, open→`violet`+dot live,
closed→`neutral`.

### Attendance rows — Section 06

`ListRow`: panel + `border`, radius `2xl`, padding 12, min-height 64.
Slot `leading` (biasanya `Avatar`), `title` `bodyStrong` dan `meta`
`caption` muted (keduanya satu baris), slot `trailing` (badge status,
chevron). Dengan `onPress` seluruh row menjadi `Pressable`
(pressed → border violet + `lavenderSubtle`).

`Avatar`: lingkaran 36 (opsi 44), inisial dari nama **asli** (kata
pertama + terakhir). Tone `lavender` (default, teks violet), `pink`
(terlambat, teks `pinkInk`), `lime` (hadir, teks ink).

### Analytics — Section 07

- **Big number card:** `heroInk` (dark), angka `displayHero` + suffix
  `lime`, 3 kolom metrik di bawah dengan tint `white/5`.
- **Bar visualizer:** container `surface` + `border`, bar `lavender`,
  bar puncak `violet`, bar khusus `lime`.

### Feedback / dialog — Section 08

`Banner` primitive: radius `2xl`, padding 12–16, ikon bulat 32 di kiri,
judul `bodyStrong`, pesan `caption`. Tone `success` / `warning` /
`danger` memakai pasangan warna semantik di atas. Dismiss = tombol
kecil outline.
Empty state: blok `surface` **dashed border**, ikon panel 48 di tengah,
judul `bodyStrong`, deskripsi `body` (max 240px).

`LoadingState`: blok loading untuk aksi/izin dan keadaan tanpa layout
(list kosong, izin kamera) — spinner violet + label body muted
(default "Memuat…"), di tengah.

**Skeleton** dipakai untuk pemuatan data yang sudah punya layout tetap:
`Skeleton` (blok/item dengan shimmer `borderSubtle` ↔ `lavender`,
900ms, reverse, hormati `useReducedMotion`), `SkeletonItem`
(`row`/`card`/`hero`, mengikuti bentuk primitif aslinya), `SkeletonList`
(kumpulan dengan `count`), dan `SkeletonGroup` (pengumuman `progressbar`
untuk pembaca layar). Skeleton tidak interaktif dan tidak memakai teks
karangan. Shimmer berhenti saat data tiba (komponen di-unmount).

**Lazy screen**: layar push (detail/form/pengaturan) diimpor lewat
`lazyScreen()` saat pertama dibuka; fallback-nya `Screen` + `SkeletonList`
plus `BackButton` agar navigasi tetap responsif saat chunk dimuat. Empat
halaman dock dan layar auth tetap eager. Impor hook dari file modulnya
langsung (bukan barrel fitur) agar barrel tidak menarik layar lain ke
bundle awal. Dock sendiri tetap memasang tab aktif + tetangga saja.
`ErrorState`: blok `surface` dashed-border dengan aksen danger (ikon 48,
judul `bodyStrong`, pesan dari service, `hint` singkat, `Button` primer
"Coba lagi", serta `secondaryAction` opsional). Bedakan jelas:
`EmptyState` = data valid tapi kosong (harus punya next step/CTA sesuai
role), `ErrorState` = gagal memuat/aksi (harus punya retry).

### Screen

Kolom konten satu-satunya per layar; `withDock={false}` untuk layar
auth. `contentStyle` hanya untuk layout kolom, mis.
`{ flexGrow: 1, justifyContent: 'space-between' }` agar tombol menempel
di bawah pada HP tinggi tetapi tetap bisa discroll di HP pendek
(contoh: `LandingScreen`).

`ScreenList` memakai layout yang sama untuk daftar panjang. Baris diungkap
bertahap per `pageSize` (default 10) saat pengguna mendekati akhir list;
`SkeletonItem` muncul sebagai footer selama batch berikutnya disiapkan.
Virtualisasi FlatList (`initialNumToRender`, `maxToRenderPerBatch`,
`windowSize`) tetap berlaku, jadi hanya baris dekat viewport yang mount.

### Guard otomatis

`npm run check:ui [-- <path|glob> …]` (`scripts/check-ui-tokens.ts`)
menolak literal hex/rgba di luar `src/theme`, `fontSize`/`fontFamily`/
`fontWeight`/`fontStyle` di luar `src/theme` & `src/shared/ui`, `Text`
dari `react-native` di layar, dan copy di luar SRS (QR, Beacon, Shift,
SIAKAD, SSO, …). `--report` mencetak jumlah pelanggaran per file tanpa
gagal. `npm run lint` menambah guard `react-native/no-inline-styles` dan
`no-restricted-syntax` untuk object literal pada prop `style`.

### Bottom dock (mobile)

Latar `ink`, rounded-top `3xl`, height ~64. Tab aktif: ikon + label
`lime`. Tab pasif: `zinc-400`-ish (pakai `inkMuted`). Center FAB:
`lime` 48×48 radius `lg`, ikon `ink`, border 4px `ink`.

---

## Pola implementasi

MVVM ringan per fitur:

- **View** = screen/component React Native
- **ViewModel** = custom hook (siapkan data + aksi UI)
- **Model** = tipe domain, aturan, service Firestore

Aliran satu arah: View baca state → panggil aksi → ViewModel validasi
aturan → update state → View re-render. Nama hook & identifier final
di [kontrak bersama](docs/shared-contract.md).

Struktur folder:

```text
src/
├─ theme/tokens.ts          # SEMUA token (sumber tunggal)
├─ shared/ui/               # primitif design system (Card, Button, ...)
├─ features/<role>/        # screen + viewmodel per fitur
├─ theme/fonts.ts           # daftar file font yang dimuat useFonts
├─ state/                  # provider Firestore per role
└─ domain/                 # tipe + aturan
```

**Aturan gaya:**

1. Jangan hardcode warna/radius/spacing/typo di component — selalu import
   dari `shared/ui` (yang me-re-export token) atau `theme/tokens`.
2. Component layar = susunan primitif `shared/ui`, bukan style inline
   ad-hoc. Layout vertikal/horizontal pakai `<Stack gap="md">`;
   `gap`/`direction` didefinisikan di `StyleSheet.create`, bukan object
   literal di JSX.
3. Nama prop component mengikuti naming sticker sheet (variant, tone,
   dark, live).
4. Teks aksesibel wajib: `accessibilityRole`, `accessibilityLabel` pada
   semua kontrol non-teks.
5. Teks di layar memakai primitif `Text` (`shared/ui`), bukan `Text` dari
   `react-native`, agar font & ukuran selalu dari token.
6. Feedback setelah tulis ke Firestore hanya ditampilkan setelah promise
   berhasil; gagal → banner danger dengan pesan dari service.
7. Feedback sukses/gagal bersifat **transient**: pakai
   `useTransientFeedback` / `useTransientState`
   (`src/shared/navigation/useTransientFeedback.tsx`). Banner hilang
   setelah ~6 detik dan saat screen blur atau tab dock berubah (halaman
   dock tetap mounted di `PagerView`, jadi focus navigation saja tidak
   cukup). Error blocking yang butuh tindakan user tetap memakai
   `ErrorState`, bukan banner otomatis.

### Inline style

- Warna, spacing, radius, dan tipografi selalu dari token
  `src/theme/tokens.ts` (di-re-export oleh `src/shared/ui`).
- `style={{ ... }}` dilarang; nilai literal di dalam `style={[styles.x,
  { ... }]}` juga dilarang. Gunakan `StyleSheet.create` atau `Stack`.
- Nilai runtime (ukuran QR dinamis, warna status, inset perangkat)
  diperbolehkan, tetapi dihitung di luar JSX (`useMemo`/peta konstan),
  mis. `const frameStyle = useMemo(() => ({ width: size }), [size])`.
- `Text` dari `shared/ui`: `style` hanya untuk layout, bukan tipografi.
- Guard: `npm run lint` dan `npm run check:ui` (keduanya berjalan di CI).

## Layar & elemen

- **Pemilihan role:** dua `Card` (praktikan / asisten), masing-masing
  `CardOverline` + judul `title` + deskripsi + `Button`.
- **Jadwal:** section per status (`open` → `scheduled` → `closed`),
  judul section `overline`, isi = `AssistantSessionCard` / hero card.
- **Detail sesi:** `BackButton` saja di atas, lalu `Banner` (feedback) +
  `Card` berisi info row + aksi (`Button`). Praktikan: status presensi +
  waktu. Asisten: jumlah hadir + buka/tutup. Tanpa `Header`/top bar.
- **Beranda asisten:** cuplikan 2 sesi Jadwal selanjutnya hari ini dan 2 sesi
  Presensi; tombol "Lihat semua" membuka `AssistantAllSessions` /
  `AssistantAllAttendance`,
  kartu sesi membuka detail/rekap yang lengkap. Hero sesi aktif menyorot
  topik (`session.title`) seperti highlight knowledge pada praktikan.
- **Rekap asisten:** summary metrik + filter, lalu riwayat per sesi —
  satu `SessionAttendancePreviewCard` per sesi berisi ringkasan tepat
  waktu/terlambat dan cuplikan 2–3 praktikan hadir. Kartu dibuka untuk
  rekap lengkap (`AssistantAttendanceRoster`) yang berisi attendance rows.
- **Riwayat praktikan:** daftar catatan presensi, status + waktu.

## Status & feedback

| Status sesi | Praktikan                                    | Asisten                                 |
| ----------- | ------------------------------------------ | --------------------------------------- |
| Terjadwal   | Presensi nonaktif + alasan                 | Tawarkan **Buka sesi** (`primary`)     |
| Terbuka     | **Presensi** (`accent` lime) bila belum     | Tawarkan **Tutup sesi** + tampilkan rekap |
| Tertutup    | Presensi nonaktif, riwayat tetap terbaca    | Status tertutup + rekap                |

Feedback banner wajib setelah aksi: "Sesi dibuka", "Sesi ditutup",
"Presensi berhasil pukul …".

## Aksesibilitas & layout

- Kontras teks `ink` pada `panel`/`surface` memadai; `violet` pada
  `panel` untuk aksen.
- Target sentuh ≥ 44px; gap antar aksi ≥ 8px.
- Daftar & detail discroll termasuk saat keyboard tampil.
- Nama praktikum/kelas panjang: `numberOfLines` + ellipsis, jangan overflow.

## Data & state

Semua data layar berasal dari Firestore lewat provider di `src/state/`
(listener realtime, ter-scope ke user yang login). Fixture di
`data/fixtures/*` hanya untuk test/pengembangan — layar tidak boleh
mengimpornya. Presensi ganda dicegah oleh ID deterministik
`{sessionId}_{uid}` dan Security Rules, bukan oleh UI.

Layar yang tidak termasuk SRS Sprint 2 (modul materi, pengaturan
notifikasi/geofence) tidak ditampilkan di navigasi.

---

## Checklist untuk agentic AI

Sebelum menambah/mengubah UI:

- [ ] Baca `spec/design-sticker-sheet.md` (raw) + file ini.
- [ ] Semua warna/spacing/radius/typo dari `src/theme/tokens.ts`,
      bukan literal baru.
- [ ] Gunakan primitif `shared/ui` (Text, Button, IconButton, BackButton,
      AppTopBar/RootTopBar, Header, SectionHeader, TextField, ListRow,
      Avatar, Card, StatusBadge, Banner, LoadingState, SkeletonList,
      ErrorState, Screen, EmptyState) — buat primitif baru hanya jika belum ada.
- [ ] Chrome: root/navbar → `RootTopBar`; pushed/back → `BackButton` only.
      Jangan memakai `TopBar` lama atau native header.
- [ ] Form login memakai hint autofill kredensial (`username` +
      `current-password`) tanpa `textContentType`.
- [ ] Tidak ada konten karangan (angka, nama, lokasi, fitur di luar SRS).
- [ ] Jalankan `npm run typecheck`, `npm run lint`, dan
      `npm run format:check` sebelum selesai.
- [ ] Update file ini + sticker sheet bila menambah token/komponen baru.
