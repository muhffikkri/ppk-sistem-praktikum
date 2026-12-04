# Rencana Penyelesaian Sprint 4 — Pembayaran Denda Midtrans Sandbox

**Cakupan:** SRS-4.16 sampai SRS-4.20 (Programmer 4) dari `docs/sprint-4-prd.md`.
**Acuan proses:** `docs/proses-bisnis.md` §2 asumsi 41–48, §3 hak akses, §5.6, §6 status Denda dan Pembayaran, §7 notifikasi. Bila PRD dan proses bisnis berbeda, proses bisnis yang dipakai.
**Repo:** aplikasi `sistem-prak-after-uts` dan worker `ppk-notification-server` (fork → PR ke `muhffikkri`).

## 1. Aturan bisnis yang dipegang

| No | Aturan (proses-bisnis.md) | Akibat ke implementasi |
| --- | --- | --- |
| 41–42 | Denda hanya untuk absen terlambat, dibuat worker dalam transaksi absen, satu keterlambatan = satu denda | Pembayaran tidak membuat atau mengubah denda selain status `paid` |
| 43 | Nominal tetap Rp10.000 dari konfigurasi | Checkout mengambil `fine.amount` dari Firestore, tidak pernah dari aplikasi |
| 44 | Hanya Aslab yang membebaskan denda manual, alasan wajib | Asprak tidak punya akses ke data pembayaran |
| 45 | Bebas otomatis bila absen dibatalkan Asprak, sesi dibatalkan, atau izin disetujui | Pembebasan bisa terjadi saat transaksi masih menunggu → transaksi itu harus dibatalkan |
| 32, 35, 39 | Izin hanya bisa diajukan sebelum absen; izin menunggu batal otomatis saat absen | Praktikan yang didenda **tidak mungkin** punya izin menunggu untuk sesi itu → checkout tidak perlu ditahan karena izin |
| 46 | Status pembayaran hanya dari webhook terverifikasi | Hasil redirect dan aplikasi tidak pernah menetapkan lunas |
| 47 | Gagal/kedaluwarsa boleh diulang dengan transaksi baru; tidak ada batas waktu bayar atau sanksi | Kedaluwarsa transaksi ≠ kedaluwarsa denda; denda tetap `unpaid` |
| 48 | Pembayaran tidak mengubah status kehadiran | Tidak ada tulisan ke `attendance` dari jalur pembayaran |
| §6 | Denda: Belum dibayar → Lunas / Dibebaskan (keduanya akhir). Pembayaran: Menunggu → Berhasil / Gagal | `success` tidak pernah turun; denda `waived` tidak pernah jadi `paid` |
| §7 | Notifikasi ke Praktikan: denda baru, denda dibebaskan, pembayaran berhasil/gagal | Tidak ada notifikasi "menunggu". Pembatalan karena dibebaskan tidak mengirim "gagal" (sudah ada "dibebaskan") |
| §3 | Dashboard keuangan hanya Aslab; bayar hanya Praktikan | Rules baca `payment_transactions`: Praktikan pemilik + Aslab |

**Di luar cakupan (perlu keputusan pengajar, dicatat saja):** uang yang sudah masuk untuk denda yang kemudian dibebaskan, atau yang absennya dikoreksi jadi tepat waktu. Sistem menandai transaksinya `reconciliation`, tidak melakukan refund.

## 2. Kondisi saat ini

| Bagian | Sudah ada | Celah |
| --- | --- | --- |
| Checkout | `createFineCheckout` (worker): cek pemilik/status dalam transaksi, buat `payment_transactions/{orderId}`, panggil Snap Sandbox, pakai ulang order menunggu | Menulis `pendingOrderId`, padahal `fineFor`, app, dan seed memakai `paymentOrderId`. URL Snap kedaluwarsa tetap dipakai ulang. Order tanpa URL (crash di tengah) menggantung |
| Webhook | `/webhooks/midtrans`: signature SHA-512, status resmi `GET /v2/{id}/status`, cek nominal, idempoten | Perbandingan signature tidak timing-safe. Sukses setelah denda dibebaskan tidak dicatat. Logika tidak teruji |
| Rekonsiliasi | — | Webhook terlewat (tunnel mati) → transaksi menunggu selamanya |
| Pembebasan | `waivePatch` dan pembebasan Aslab lewat rules | Transaksi Midtrans yang masih menunggu tidak dibatalkan |
| App | Daftar, detail, riwayat tagihan; notifikasi diarahkan ke detail | `Linking.openURL` keluar ke browser tanpa jalan kembali; status menunggu tidak terlihat; logika di screen |
| Rules | Klien tidak bisa menulis transaksi | Semua Asprak bisa membaca semua transaksi (bertentangan §3); belum ada uji rules |

## 3. Fase

Ada **8 fase (0–7)**. Fase 1–3 di worker, Fase 4–6 di app, Fase 7 penutup kedua repo.

| Fase | Isi | Repo | Commit | Estimasi |
| --- | --- | --- | --- | --- |
| 0 | Penyiapan akun Midtrans Sandbox | — | — | ½ hari |
| 1 | Aturan pembayaran murni + tes | worker | W1–W4 | 1 hari |
| 2 | Checkout dan webhook memakai aturan | worker | W5–W6 | 1 hari |
| 3 | Rekonsiliasi dan pembebasan | worker | W7–W9 | 1 hari |
| 4 | Domain dan service app | app | A1–A3 | ½ hari |
| 5 | Alur bayar dan layar | app | A4–A7 | 1 hari |
| 6 | Rules dan index | app | A8–A9 | ½ hari |
| 7 | Uji end-to-end Sandbox, dokumen, PR | keduanya | W10, A10 | 1 hari |

**Total ±6½ hari.**

### Fase 0 — Penyiapan Sandbox (tanpa commit)

1. Masuk `dashboard.sandbox.midtrans.com`, salin Server Key `SB-Mid-server-…`.
2. Isi `MIDTRANS_SERVER_KEY` di `.env` worker. Jangan di app dan jangan di `EXPO_PUBLIC_*`.
3. *Settings → Payment → Notification URL*: `https://<host-tunnel>/webhooks/midtrans`. *Finish Redirect URL*: `ppkmobile://payment-finish`.
4. Aktifkan kartu kredit, VA BCA/BNI, QRIS.
5. Smoke test: `/createFineCheckout` dengan token Praktikan uji → buka URL Snap → kartu `4811 1111 1111 1114`, OTP `112233` → webhook terlihat di log worker.

Catatan: worker live jalan di host pemilik repo, jadi isi `.env` dan restart dilakukan di sana (`git pull && docker compose up -d --build`).

## 4. Rencana commit

**Realisasi:** worker `feat/pembayaran-midtrans` (muhffikkri/ppk-notification-server#16, webhook W6 dikerjakan sebelum checkout W5 karena checkout memakai jalur sinkronisasi webhook); app dipecah menjadi `fix/rules-transaksi-pembayaran` (A8–A9, muhffikkri/ppk-sistem-praktikum#113) dan `feat/pembayaran-midtrans` (A0–A7, A10).

Aturan untuk semua commit:

- Conventional Commits `type(scope): ringkasan` dalam bahasa Indonesia, mengikuti riwayat repo (`feat(pembayaran)`, `fix(rules)`, `test(rules)`).
- Satu perubahan logis per commit; setiap commit lolos tes sendiri.
- Penulis hanya developer. **Tanpa trailer `Co-Authored-By`, tanpa menyebut AI/bot** di pesan commit maupun PR.
- Cek setelah commit: `git log -1 --format='%an%n%B'`.

### Worker — branch `feat/pembayaran-midtrans` dari `origin/main` terbaru

Setiap commit: `npm run check && npm test`.

**W1 — `refactor(pembayaran): pindahkan helper Midtrans ke paymentRules`**
- File baru `src/paymentRules.js`; pindahkan `mapMidtransStatus`, `midtransAuth`, `midtransSignature` dari `backendRules.js`.
- Perbarui import di `backendActions.js`; tambahkan `node --check src/paymentRules.js` ke skrip `check`.
- Pindahkan tes Midtrans dari `test/backendRules.test.js` ke `test/paymentRules.test.js`.
- Tanpa perubahan perilaku.

**W2 — `fix(pembayaran): simpan order aktif denda di paymentOrderId`**
- `createFineCheckout` dan `midtransWebhook` menulis/menghapus `paymentOrderId`, bukan `pendingOrderId`, sesuai `fineFor`, tipe `Fine` di app, dan seed.
- Data uji lama yang memakai `pendingOrderId` diatasi dengan seed ulang, tanpa kode cadangan.

**W3 — `fix(pembayaran): bandingkan signature Midtrans secara timing-safe`**
- `midtransSignatureMatches(payload, serverKey)` memakai `crypto.timingSafeEqual`; panjang berbeda langsung `false`.
- Tes: valid, satu karakter salah, panjang beda, field kosong.

**W4 — `feat(pembayaran): aturan kelayakan checkout dan transisi webhook`**
Fungsi murni di `paymentRules.js`, belum dipakai (dipakai di W5–W6):
- `checkoutDecision({ fine, uid, activeTx, nowMs })` → `reject` (`not_found`, `not_owner`, `already_paid`, `waived`) / `reuse` (menunggu, ada URL, belum lewat `SNAP_EXPIRY_MINUTES = 60`) / `verify` (menunggu tapi tanpa URL atau sudah lewat batas) / `create`.
- `webhookTransition({ tx, fine, official })` → `{ txPatch, finePatch, notify }`:
  - `success` sudah akhir → diabaikan; `failed` + status `pending` → diabaikan; `failed` + `success` terlambat → diterima.
  - Nominal resmi ≠ nominal transaksi (termasuk string `"10000.00"`) → diabaikan.
  - `success` + denda `unpaid` → denda `paid`, `paidAt` = `settlement_time`, `paymentOrderId` dihapus.
  - `success` + denda `waived` → transaksi `success` dengan `reconciliation: "paid_after_waived"`; denda tetap `waived`.
  - `success` + denda sudah `paid` oleh order lain → `reconciliation: "duplicate_payment"`.
  - `failed` → `paymentOrderId` dihapus hanya bila sama dengan order ini; denda tetap `unpaid`.
  - Tidak pernah menghasilkan patch ke `attendance` (asumsi 48).
- Tes satu kasus per cabang di `test/paymentRules.test.js`.

**W5 — `feat(pembayaran): kedaluwarsa Snap dan verifikasi order lama sebelum checkout baru`**
- Body Snap memakai `expiry: { unit: "minutes", duration: SNAP_EXPIRY_MINUTES }`.
- `createFineCheckout` memakai `checkoutDecision`. Pada `verify`: baca dalam transaksi → panggil status Midtrans di luar transaksi (404 = belum dibayar → `failed`, alasan `expired`) → terapkan `webhookTransition` dalam transaksi baru → buat order baru.
- Panggilan jaringan tidak pernah di dalam `runTransaction`, karena transaksi bisa diulang.

**W6 — `feat(pembayaran): webhook memakai transisi bersama dan mencatat kasus rekonsiliasi`**
- `midtransWebhook` memakai `midtransSignatureMatches` dan `webhookTransition`; seluruh `get` sebelum `update`.
- Respons tetap 200 untuk order tak dikenal atau duplikat agar Midtrans berhenti mengirim ulang; 403 untuk signature salah; 5xx hanya bila status resmi gagal diambil (Midtrans akan mencoba lagi).

**W7 — `feat(pembayaran): endpoint syncFinePayment untuk cek status dari aplikasi`**
- `POST /syncFinePayment { fineId }`, didaftarkan di peta aksi `index.js`; hanya Praktikan pemilik.
- Bila denda punya `paymentOrderId` menunggu → ambil status resmi → `webhookTransition`. Mengembalikan status terbaru.
- Dipanggil app saat kembali dari halaman pembayaran dan dari tombol **Cek status**.

**W8 — `feat(pembayaran): penyapu transaksi menunggu yang tidak menerima webhook`**
- Interval `PAYMENT_SWEEP_INTERVAL_MS` (default 300000), mengikuti pola penutup sesi otomatis.
- Query `status == "pending"` dan `createdAt < now − 10 menit`, `limit(50)`, sinkronkan satu per satu.
- Butuh index A9 ter-deploy lebih dulu.

**W9 — `feat(pembayaran): batalkan transaksi Midtrans saat denda dibebaskan`**
- Di handler `fines.removed` (denda keluar dari query `unpaid`): bila status baru `waived` dan dokumen lama punya `paymentOrderId` → `POST /v2/{orderId}/cancel`; 404/412 dianggap selesai.
- Transaksi ditandai `failed`, `failureReason: "fine_waived"`. Notifikasi "pembayaran gagal" **tidak** dikirim untuk alasan ini, karena Praktikan sudah menerima "denda dibebaskan" (§7).
- Bila ternyata sudah `settlement`, jalur W6 mencatat `paid_after_waived`.
- Tes di `pushEvents.test.js`: `paymentEvents` tidak menghasilkan event untuk `fine_waived`.

**W10 — `docs(pembayaran): langkah Midtrans Sandbox, env, dan endpoint pembayaran`**
- README: penyiapan Sandbox, URL webhook, `/syncFinePayment`, penyapu.
- `.env.example`: `PAYMENT_SWEEP_INTERVAL_MS`. `CHANGELOG.md`.

### App — branch `feat/pembayaran-midtrans` dari `main` terbaru

Setiap commit: `npx tsc --noEmit`, `npx expo lint`, `npm test`, `npm run check:ui`, `npm run verify:contracts`; A8 juga `npm run test:rules`.

**A0 — `docs(pembayaran): rencana penyelesaian Midtrans Sandbox Sprint 4`**
- Dokumen ini.

**A1 — `feat(denda): status bayar tagihan di domain finePayment`**
- `src/domain/finePayment.ts`: `finePaymentState(fine, latestTx)` → `payable` / `awaiting` / `retry` / `paid` / `waived`, plus label tombol dan banner (Bayar sekarang, Lanjutkan pembayaran, Bayar ulang).
- `paymentStatusLabel`: Menunggu / Berhasil / Gagal; `failureReasonLabel`: `expire`/`expired` → Kedaluwarsa, `deny` → Ditolak, `cancel` → Dibatalkan, `fine_waived` → Dibatalkan karena denda dibebaskan.
- `finePayment.test.ts`, didaftarkan di skrip `test` `package.json`.

**A2 — `feat(pembayaran): tipe transaksi memuat status rekonsiliasi`**
- `PaymentTransaction.reconciliation?: 'paid_after_waived' | 'duplicate_payment'`; normalizer di `paymentService.ts` hanya menerima dua nilai itu.

**A3 — `feat(pembayaran): layanan cek status dan transaksi per tagihan`**
- `syncFinePayment(fineId)` lewat `callServerAction('/syncFinePayment')`.
- `subscribeFinePayments(uid, fineId)`: `where studentId`, `where fineId`, `orderBy createdAt desc`, `limit(5)`.
- Index `studentId ASC, fineId ASC, createdAt DESC` di `firestore.indexes.json` pada commit yang sama.

**A4 — `refactor(denda): pindahkan alur bayar ke hook useFineCheckout`**
- `src/features/fines/useFineCheckout.ts` memegang `paying`, `payError`, `onPay`; screen hanya menampilkan. Tanpa perubahan perilaku.

**A5 — `feat(denda): buka checkout di sesi browser dan cek status saat kembali`**
- Ganti `Linking.openURL` dengan `WebBrowser.openAuthSessionAsync(redirectUrl, 'ppkmobile://payment-finish')` (`expo-web-browser` sudah terpasang; cek API di docs v58 sebelum menulis).
- Apa pun hasilnya (`success`, `cancel`, `dismiss`) → `syncFinePayment`. Tampilan mengikuti listener Firestore, bukan hasil redirect.

**A6 — `feat(denda): detail tagihan menampilkan transaksi menunggu dan bayar ulang`**
- `awaiting` → Banner "Menunggu pembayaran" + **Lanjutkan pembayaran** + **Cek status**.
- `retry` → Banner alasan gagal + **Bayar ulang**.
- Tanpa teks batas waktu bayar atau sanksi (asumsi 47).

**A7 — `feat(pembayaran): riwayat menampilkan metode, waktu transaksi, dan alasan gagal`**
- `StudentPaymentHistoryScreen` memakai label A1; transaksi gagal tetap tampil; `ScreenList` dengan `keyExtractor` id dokumen; data states `SkeletonList` / `ErrorState` / `EmptyState`.

**A8 — `fix(rules): batasi baca transaksi pembayaran ke Praktikan pemilik dan Aslab`**
- `payment_transactions` read: `isAslab()` atau `isStudent() && resource.data.studentId == request.auth.uid`. Tulis tetap `false`.
- Kasus di `scripts/test-attendance-rules.mts`: Praktikan baca miliknya ✓ / milik orang lain ✗; Aslab ✓; Asprak ✗; klien create/update transaksi ✗; klien ubah denda ke `paid` ✗; Aslab bebaskan denda yang punya `paymentOrderId` ✓.
- Satu commit karena rules wajib dikirim bersama tesnya (AGENTS.md).

**A9 — `feat(index): index transaksi menunggu untuk penyapu pembayaran worker`**
- `payment_transactions`: `status ASC, createdAt ASC`. Query-nya ada di worker (W8), jadi index masuk commit sendiri.

**A10 — `docs(uji): skenario pembayaran Midtrans Sandbox`**
- Tambahkan tabel §5 ke `docs/skenario-pengujian.md` beserta akun seed yang dipakai.

## 5. Uji end-to-end Sandbox (Fase 7)

Dev build Android, worker + tunnel aktif. Simulator: `simulator.sandbox.midtrans.com`.

| # | Skenario | Hasil yang diharapkan |
| --- | --- | --- |
| 1 | Kartu `4811 1111 1111 1114`, OTP `112233` | Transaksi Berhasil, denda Lunas, notifikasi berhasil, rekap tetap **terlambat** |
| 2 | VA BCA, belum dibayar | Menunggu, banner + Lanjutkan pembayaran, tanpa notifikasi |
| 3 | Bayar VA lewat simulator | Menunggu → Berhasil tanpa membuka ulang app |
| 4 | Kartu ditolak | Gagal, tercatat di riwayat, notifikasi gagal, Bayar ulang membuat transaksi baru |
| 5 | Biarkan transaksi lewat 60 menit | Gagal (Kedaluwarsa); denda tetap Belum dibayar, bisa dibayar ulang |
| 6 | Ketuk Bayar dua kali cepat | Satu transaksi menunggu saja |
| 7 | Kirim ulang webhook yang sama | Tidak ada notifikasi atau perubahan ganda |
| 8 | Webhook signature salah | 403, Firestore tidak berubah |
| 9 | Webhook nominal diubah | Diabaikan, status tetap |
| 10 | Matikan tunnel → bayar → nyalakan | Cek status / penyapu menandai Lunas |
| 11 | Transaksi menunggu → Aslab bebaskan denda | Transaksi dibatalkan di Midtrans, Praktikan hanya menerima "denda dibebaskan" |
| 12 | Transaksi menunggu → Asprak batalkan absen | Sama dengan #11 |
| 13 | Masuk sebagai Asprak | Tidak bisa membaca transaksi |
| 14 | Masuk di perangkat lain | Riwayat dan status sama |
| 15 | Izin push ditolak | Status tetap terlihat di aplikasi dan inbox |

## 6. Urutan merge dan deploy

1. App: A8 + A9 → `firebase deploy --only firestore:rules,firestore:indexes --project project-praktikum-sprint`; tunggu index selesai dibangun.
2. Worker: PR fork → `muhffikkri/ppk-notification-server`; pemilik host mengisi `.env` dan restart.
3. App: merge sisa commit, uji §5, PR dengan body masalah / solusi / dampak rules & index / cara uji.

## 7. Risiko

- **Tunnel mati saat demo** → webhook hilang. Mitigasi: W7 + W8.
- **Midtrans lambat** → timeout 15 detik sudah ada; tampilkan pesan coba lagi, jangan buat order baru otomatis.
- **Rules/index tidak ikut deploy** → urutan §6 masuk checklist PR.
- **Kasus rekonsiliasi** (uang masuk untuk denda yang dibebaskan atau absen yang dikoreksi jadi tepat waktu) → hanya ditandai; kebijakan refund diputuskan pengajar.
