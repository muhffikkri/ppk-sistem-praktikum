# Skenario Pengujian Alur Praktikum

Data uji berasal dari `scripts/seed-firestore.ts` (data di `scripts/seed/`).
Isinya mata kuliah **Struktur Data** dengan tiga kelas praktikum. Nama Asprak dan
Praktikan diambil dari daftar kelas GASAL 2026/2027. Acuan aturannya ada di
`docs/proses-bisnis.md`.

## 0. Persiapan

1. Jalankan seed **tepat sebelum mulai menguji**, karena tiga sesi "langsung uji"
   dihitung dari jam seed dijalankan:

   ```bash
   npm run seed -- --reset
   ```

   `--reset` menghapus semua koleksi aplikasi dan akun uji `@kampus.ac.id` di luar
   seed, misalnya Vito dan Nanda yang mendaftar saat uji sebelumnya. Setelah itu
   data seed ditulis ulang. Akun Google tidak dihapus, tetapi profilnya hilang,
   sehingga perlu memilih peran lagi.
2. Catat jam yang dicetak di bagian **Sesi langsung uji (WIB)**.
3. Password semua akun adalah `SEED_DEMO_PASSWORD` di `.env`.
4. Worker (`EXPO_PUBLIC_NOTIFICATION_SERVER_URL`) harus hidup. Buka/tutup sesi,
   QR, absen, denda, dan pembayaran semuanya lewat worker.
5. **Uji absen dari luar kampus.** Titik Lab C dan Lab D ada di Informatika
   Undip dengan radius 100 m. Masuk sebagai Aslab, buka **Lab**, lalu geser titik
   lab ke lokasimu atau naikkan radius (maks. 500 m). Tanpa langkah ini, absen QR
   akan ditolak karena "di luar radius".
6. Pakai dua perangkat atau emulator: satu untuk Asprak yang menampilkan QR, satu
   untuk Praktikan yang memindai QR.

## 1. Akun

| Peran | Email | Nama | Kelas | Catatan uji |
| --- | --- | --- | --- | --- |
| Aslab | `gege@kampus.ac.id` | Gege | ikut mengajar E2, B1, C1 | admin semua alur |
| Asprak | `izzat@kampus.ac.id` | Muhammad Izzat Fauzan Putra Arya | E2 | |
| Asprak | `firdaus@kampus.ac.id` | Muhammad Firdaus Argifari | E2 | |
| Asprak | `dzaki@kampus.ac.id` | Dzaki Fathul 'Alim Cahyo | B1 | buka sesi B1 P3 |
| Asprak | `rivaldi@kampus.ac.id` | An Al Rivaldi | B1 | |
| Asprak | `rofad@kampus.ac.id` | Muhammad Rofad Hamdani | C1 | sesi C1 P2 sedang terbuka |
| Asprak | `fahri@kampus.ac.id` | Muhammad Fahri | C1 | |
| Praktikan | `ummu@kampus.ac.id` | Ummu Diana Maghfiroh · 24060125140203 · E | E2 | denda belum dibayar |
| Praktikan | `anis@kampus.ac.id` | Anis Luthfi Abdul Aziz · 24060125130087 · E | E2 | denda sudah dibayar |
| Praktikan | `athallah@kampus.ac.id` | Athallah Muhammad Pasya · 24060125140156 · E | E2 | absen manual, izin disetujui |
| Praktikan | `bagus@kampus.ac.id` | Bagus Jatmiko · 24060125140229 · E | E2 | alpa, denda dibebaskan, izin menunggu |
| Praktikan | `adjie@kampus.ac.id` | Adjie Akbar Paizal · 24060125120019 · E | E2 | izin ditolak |
| Praktikan | `sheren@kampus.ac.id` | Sheren Gracia Ibrena Ketaren · 24060125130105 · B | B1 | selalu tepat waktu |
| Praktikan | `alfian@kampus.ac.id` | Alfian Helmy · 24060125130116 · B | B1 | denda belum dibayar |
| Praktikan | `rifa@kampus.ac.id` | Rifa Safiya · 24060125140132 · B | B1 | izin ditolak |
| Praktikan | `zaki@kampus.ac.id` | Muhammad Zaki Najwa · 24060125130060 · B | B1 | izin kedaluwarsa |
| Praktikan | `ryan@kampus.ac.id` | Ryan Ademaputra · 24060125140188 · C | B1 | izin menunggu di sesi langsung uji |
| Praktikan | `nadia@kampus.ac.id` | Nadia Lailatun · 24060125120011 · C | C1 | sudah absen di sesi terbuka |
| Praktikan | `mutiara@kampus.ac.id` | Mutiara Ayu Pramono · 24060123140131 · C | C1 | pembayaran gagal, denda belum dibayar |
| Praktikan | `zulfa@kampus.ac.id` | Zulfa Nabilah · 24060124130095 · C | C1 | alpa |
| Praktikan | `andhika@kampus.ac.id` | Mohammad Andhika Ramadhan · 24060124140190 · C | C1 | |
| Praktikan | `joshua@kampus.ac.id` | Joshua Briliant Suryana · 24060125120048 · C | C1 | denda sudah dibayar |
| Praktikan | `arden@kampus.ac.id` | Arden Rafa Gani · 24060125140240 · D | **belum punya kelas** | uji tambah peserta |

Belum terdaftar (untuk uji pendaftaran):

- **Vito Aliffiano Royyandinova**, NIM `24060125130069`. Penempatannya ke E2 sudah
  menunggu berdasarkan NIM, jadi Vito otomatis masuk E2 begitu mendaftar.
- **nanda@kampus.ac.id** sudah diundang sebagai Asprak tetapi belum mendaftar.

## 2. Data kelas dan sesi

| Kelas | Lab | Toleransi | Asprak |
| --- | --- | --- | --- |
| E2 | Lab C | 15 menit | izzat, firdaus |
| B1 | Lab D | 10 menit | dzaki, rivaldi |
| C1 | Lab C | 0 menit | rofad, fahri |

Lab E nonaktif (sedang renovasi). Lab ini tidak boleh muncul sebagai pilihan
untuk sesi baru dan tidak tampil di peta.

H = hari seed dijalankan. "Seed" = jam yang dicetak saat seed dijalankan.

| Sesi | Waktu (WIB) | Status | Isi |
| --- | --- | --- | --- |
| E2 P1 | H−14, 08.00–10.00 | Tertutup | Ummu dan Adjie tepat waktu. Anis terlambat 7 menit, denda **lunas**. Athallah **absen manual**. Bagus alpa. |
| E2 P2 | H−7, 08.00–10.00 | Tertutup | Ummu terlambat 16 menit, denda **belum dibayar**. Anis tepat waktu. Athallah izin **disetujui**. Bagus terlambat, denda **dibebaskan**. Adjie izin **ditolak**. |
| **E2 P3** | seed + 3 jam | Terjadwal | Izin Bagus **menunggu**. Dipakai untuk uji geser dan batal. |
| E2 P4 | H+7, 08.00–10.00 | Terjadwal | |
| B1 P1 | H−9, 13.00–15.00 | Tertutup | Alfian terlambat, denda belum dibayar. Rifa izin ditolak. Yang lain tepat waktu. |
| B1 P2 | H−2, 13.00–15.00 | **Terlewat** | Tidak pernah dibuka. Izin Zaki **kedaluwarsa**. |
| **B1 P3** | seed + 15 menit | Terjadwal | Izin Ryan menunggu. Dipakai untuk uji buka sesi dan absen QR. |
| B1 P4 | H+5, 13.00–15.00 | Terjadwal | |
| C1 P1 | H−6, 15.00–17.00 | Tertutup | Mutiara terlambat, pembayaran **gagal**. Joshua terlambat, denda lunas. Zulfa alpa. |
| **C1 P2** | seed − 10 menit s.d. seed + 110 menit | **Terbuka** | Nadia sudah absen tepat waktu. Toleransi 0, jadi absen sekarang **pasti terlambat**. |
| C1 P3 | H+1, 15.00–17.00 | **Dibatalkan** | Alasan: "Asprak mengikuti lomba di luar kota" |
| C1 P4 | H+8, 15.00–17.00 | Terjadwal | |

## 3. Skenario Aslab (gege)

| ID | Langkah | Hasil yang diharapkan |
| --- | --- | --- |
| A-01 | Masuk sebagai gege | Beranda Aslab tampil: dashboard lab, jumlah Praktikan, dan sesi berjalan (C1 P2). |
| A-02 | Dashboard: ganti filter hari, minggu, dan bulan | Angka berubah sesuai periode. Sesi terlewat B1 P2 muncul. |
| A-03 | Keuangan denda | Total 6 denda: 2 lunas (Anis, Joshua), 1 dibebaskan (Bagus), 3 belum dibayar (Ummu, Alfian, Mutiara). |
| A-04 | Lab → ubah Lab C: geser titik dan radius | Tersimpan. Radius di atas 500 atau di bawah 10 ditolak. |
| A-05 | Lab → tambah lab baru, lalu nonaktifkan | Lab baru muncul. Setelah dinonaktifkan, lab hilang dari pilihan sesi dan dari peta. |
| A-06 | Undang Asprak baru (email sembarang `@kampus.ac.id`) | Undangan tercatat dan email itu bisa mendaftar sebagai Asprak. |
| A-07 | Kelola kelas → E2 → tambah peserta **Arden** | Arden masuk E2. Saat Arden masuk aplikasi, jadwal E2 tampil. |
| A-08 | Tempatkan peserta dengan NIM yang belum terdaftar | Penempatan tercatat sebagai menunggu dan diklaim saat pemilik NIM mendaftar (lihat P-01). |
| A-09 | Pindahkan Praktikan (misal Ryan dari B1 ke C1) | Ryan pindah kelas. Sesi yang belum dibuka mengikuti roster baru, sesi lampau tidak berubah. |
| A-10 | Ubah toleransi E2 menjadi 5 menit | Tersimpan. Berlaku untuk sesi yang dibuka setelahnya. |
| A-11 | Buat kelas baru (misal "SD A1", Lab D, 2 Asprak) | Kelas baru muncul. Memilih lebih dari 2 Asprak ditolak. |
| A-12 | Pola jadwal untuk kelas baru dengan jam yang bentrok dengan B1 di Lab D | Ditolak karena bentrok. Setelah jam diganti, sesi mingguan terbentuk. |
| A-13 | Buka sesi atas nama Asprak (override) pada sesi yang masuk jendela buka | Sesi terbuka. Praktikan mendapat notifikasi. |
| A-14 | Batalkan sesi lalu buat sesi pengganti (pakai B1 P2 yang terlewat atau C1 P3 yang dibatalkan) | Sesi pengganti terjadwal dan tertaut ke sesi asal. |
| A-15 | Denda → bebaskan denda Alfian dengan alasan | Status menjadi dibebaskan dan alasan tersimpan. Alfian mendapat notifikasi. Bebaskan tanpa alasan ditolak. |
| A-16 | Rekap kehadiran per kelas | E2: Bagus alpa di P1, Athallah izin di P2, dan seterusnya, sesuai tabel §2. |

## 4. Skenario Asprak

| ID | Akun | Langkah | Hasil yang diharapkan |
| --- | --- | --- | --- |
| S-01 | nanda (belum ada akun) | Daftar sebagai Asprak dengan nanda@kampus.ac.id | Berhasil karena sudah diundang. Mendaftar dengan email yang tidak diundang ditolak. |
| S-02 | izzat | Buka Jadwal | Hanya sesi E2 yang tampil. Ada 1 izin menunggu di E2 P3. |
| S-03 | izzat | Coba buka E2 P3 lebih dari 15 menit sebelum jam mulai | Ditolak karena belum masuk jendela buka sesi. |
| S-04 | izzat | Geser E2 P3 (ubah jam atau lab) | Berhasil bila lebih dari 1 jam sebelum mulai. Pilihan yang bentrok ditolak. Praktikan dan Aslab mendapat notifikasi. |
| S-05 | izzat | Batalkan E2 P4 dengan alasan, lalu buat pengganti | Sesi dibatalkan dan pengganti terjadwal. |
| S-06 | izzat | Izin Bagus (E2 P3): baca alasan dan klasifikasi AI, lalu setujui | Status disetujui. Bagus mendapat notifikasi. |
| S-07 | dzaki | **Buka B1 P3** mulai 15 menit sebelum jamnya | Sesi terbuka. Praktikan B1 mendapat notifikasi. |
| S-08 | dzaki | Tampilkan QR | QR berganti berkala dan daftar hadir diperbarui real-time saat Praktikan absen. |
| S-09 | dzaki | Absen manual Rifa dengan alasan "GPS error" | Tercatat manual. Bila lewat batas toleransi, tercatat terlambat dan denda dibuat. |
| S-10 | dzaki | Batalkan atau koreksi satu absen | Absen terhapus atau terkoreksi, dan denda yang terkait ikut menyesuaikan. |
| S-11 | dzaki | Buat izin manual untuk Praktikan yang belum absen | Izin langsung berstatus disetujui. |
| S-12 | dzaki | Tutup B1 P3 | Status menjadi tertutup. Praktikan yang belum absen dan tanpa izin terhitung alpa di rekap. |
| S-13 | dzaki | Saat B1 P3 masih terbuka, buka sesi lain miliknya | Ditolak, karena satu Asprak hanya boleh punya satu sesi terbuka. |
| S-14 | rofad | Buka C1 P2 (sudah terbuka) | Nadia tercatat hadir tepat waktu. Absen baru tercatat terlambat. |
| S-15 | rofad | Biarkan C1 P2 sampai lewat jam selesai | Worker menutup sesi otomatis. |
| S-16 | rivaldi | Lihat B1 P2 (terlewat) | Status Terlewat. Izin Zaki kedaluwarsa dan tidak bisa diputuskan lagi. |
| S-17 | izzat | Coba buka atau ubah sesi kelas B1 lewat detail sesi | Sesi B1 tidak tampil atau aksinya ditolak, karena izzat bukan Asprak B1. |

## 5. Skenario Praktikan

| ID | Akun | Langkah | Hasil yang diharapkan |
| --- | --- | --- | --- |
| P-01 | vito (belum ada akun) | Daftar sebagai Praktikan: NIM 24060125130069, kelas E, angkatan 2025, email vito@kampus.ac.id | Langsung masuk E2 tanpa menunggu Aslab, karena penempatan berdasarkan NIM sudah menunggu. |
| P-02 | arden (sebelum A-07) | Masuk | Tampil keadaan belum ditempatkan, tanpa jadwal. |
| P-03 | sheren | Saat B1 P3 dibuka Dzaki, pindai QR dalam toleransi 10 menit | Tercatat tepat waktu dan tidak ada denda. |
| P-04 | alfian | Pindai QR B1 P3 setelah lewat 10 menit dari jam mulai | Tercatat terlambat. Denda Rp10.000 dibuat dan notifikasi masuk. |
| P-05 | ryan | Pindai QR B1 P3 (izinnya masih menunggu) | Absen tercatat dan izin otomatis dibatalkan oleh sistem. |
| P-06 | zaki | Pindai QR dari luar radius lab | Ditolak dengan pesan di luar radius. |
| P-07 | zaki | Pindai QR yang sudah kedaluwarsa (foto QR lama) | Ditolak. |
| P-08 | mutiara | Pindai QR C1 P2 (toleransi 0) | Tercatat terlambat dan denda baru dibuat. |
| P-09 | nadia | Pindai QR C1 P2 lagi | Ditolak karena sudah absen. |
| P-10 | adjie | Ajukan izin untuk E2 P4 | Status menunggu dan klasifikasi AI tampil. |
| P-11 | adjie | Batalkan izin tersebut | Status dibatalkan. Izin bisa diajukan lagi. |
| P-12 | bagus | Lihat izin E2 P3 setelah S-06 | Disetujui dan notifikasi keputusan masuk. |
| P-13 | ummu | Denda → bayar denda E2 P2 (Midtrans sandbox) | Pembayaran menunggu, lalu berhasil. Denda menjadi lunas. |
| P-14 | mutiara | Lihat riwayat pembayaran, lalu bayar ulang denda C1 P1 | Transaksi gagal lama tampil. Pembayaran ulang bisa dibuat. |
| P-15 | anis | Lihat denda | Denda E2 P1 lunas dan tombol bayar tidak muncul. |
| P-16 | bagus | Lihat denda | Denda E2 P2 dibebaskan, alasan tampil, dan tidak bisa dibayar. |
| P-17 | athallah | Riwayat absen | P1 absen manual, P2 izin disetujui. |
| P-18 | zulfa | Riwayat absen | C1 P1 alpa tanpa denda (alpa tidak didenda). |
| P-19 | sheren | Ajukan izin untuk B1 P2 yang terlewat atau sesi yang sudah lewat | Ditolak, karena izin hanya untuk sesi yang belum selesai. |
| P-20 | semua | Lihat jadwal | C1 P3 tampil Dibatalkan beserta alasannya. Peta menampilkan Lab C dan Lab D, tanpa Lab E. |

### Pembayaran Midtrans Sandbox

Butuh worker dengan `MIDTRANS_SERVER_KEY` Sandbox dan webhook terdaftar (lihat README worker). Kartu uji `4811 1111 1111 1114`, OTP `112233`; VA dan QRIS dibayar lewat `simulator.sandbox.midtrans.com`.

| ID | Akun | Langkah | Hasil yang diharapkan |
| --- | --- | --- | --- |
| M-01 | ummu | Bayar denda E2 P2 dengan kartu uji | Transaksi Berhasil, denda Lunas, notifikasi pembayaran berhasil. Rekap E2 P2 tetap **terlambat**. |
| M-02 | alfian | Bayar dengan VA BCA, tutup halaman tanpa membayar | Detail menampilkan **Menunggu pembayaran**, tombol Lanjutkan pembayaran dan Cek status. Tidak ada notifikasi. |
| M-03 | alfian | Bayar VA M-02 lewat simulator | Status menjadi Lunas tanpa membuka ulang aplikasi. |
| M-04 | mutiara | Bayar dengan kartu yang ditolak | Transaksi Gagal di riwayat beserta alasannya, notifikasi gagal, tombol **Bayar ulang** membuat transaksi baru. |
| M-05 | mutiara | Biarkan transaksi menunggu lewat 60 menit | Transaksi Gagal (waktu habis); denda tetap Belum bayar dan bisa dibayar ulang. |
| M-06 | ummu | Ketuk Bayar dua kali cepat | Hanya satu transaksi menunggu yang dibuat. |
| M-07 | — | Kirim ulang webhook yang sama dengan `curl` | Tidak ada perubahan atau notifikasi ganda. |
| M-08 | — | Kirim webhook dengan signature salah | Worker menjawab 403, Firestore tidak berubah. |
| M-09 | alfian | Matikan tunnel, bayar VA lewat simulator, nyalakan lagi, ketuk Cek status | Denda Lunas; tanpa Cek status, penyapu worker menandainya dalam ±5 menit. |
| M-10 | gege + alfian | Alfian membuka pembayaran VA, lalu Gege membebaskan dendanya | Transaksi dibatalkan di Midtrans, Alfian hanya menerima notifikasi denda dibebaskan, tombol bayar hilang. |
| M-11 | dzaki | Buka riwayat pembayaran Praktikan lewat query manual | Ditolak rules; Asprak tidak membaca transaksi. |
| M-12 | ummu | Masuk di perangkat lain | Riwayat dan status pembayaran sama. |

## 6. Notifikasi yang dicek

Saat menjalankan skenario di atas, pastikan notifikasi berikut masuk ke penerima
yang benar:

- sesi dibuka
- sesi digeser
- sesi dibatalkan
- izin diajukan (ke Asprak)
- keputusan izin (ke Praktikan)
- denda dibuat
- denda dibebaskan
- pembayaran berhasil atau gagal
- ditempatkan ke kelas

## 7. Ulangi dari awal

Untuk mengulang semua skenario dari keadaan awal:

```bash
npm run seed -- --reset
```
