# **TEMPLATE LAPORAN PENGUMPULAN TUGAS BESAR** 

Mata Kuliah: Pengembangan Platform Khusus (PPK) 

|**Nama Aplikasi**|[Isi Nama Aplikasi Kelompok]|
|---|---|
|**Nama Kelompok**|[Isi Nama Tim / Nomor Kelompok]|
|**Kelas / Tahun Akademik**|[Isi Kelas — Gasal 2026/2027]|



## **1. Identitas Kelompok & Pembagian Beban Kerja** 

### **1.1 Tautan Artefak Proyek** 

- **Repositori GitHub/GitLab:** [https://github.com/username/nama-repo] (Pastikan riwayat commit mencerminkan kontribusi seluruh anggota) 

- **Tautan Demo / File APK:** [https://drive.google.com/...] 

- **Tautan Dokumentasi API (Postman/Swagger - Opsional):** [https://documenter.getpostman.com/...] 

### **1.2 Matriks Pembagian Tugas & Beban Kerja** 

**Catatan Pengisian:** Total persentase beban kerja seluruh anggota harus berjumlah 100%. Tuliskan modul atau fitur spesifik yang dikerjakan oleh masing-masing anggota secara jujur dan terukur. 

|**No**|**Nama Lengkap**|**NIM**|**Peran Utama**|**Rincian Tugas &**<br>**Modul yang**<br>**Dikerjakan**|**Beban (%)**|
|---|---|---|---|---|---|
|1|(Contoh) Andi<br>Pratama|24060123120001|Mobile Lead &<br>Auth|Setup proyek React<br>Native/Expo,<br>integrasi Google<br>Sign-In,<br>penyimpanan<br>token lokal<br>(MMKV), dan<br>halaman Profil.|35%|
|2|(Contoh) Siti<br>Rahmawati|24060123130045|Frontend & State|Desain UI/UX<br>seluruh layar,<br>implementasi<br>halaman<br>Dashboard,<br>Riwayat Transaksi,<br>serta validasi form<br>input.|35%|
|3|(Contoh) Budi<br>Santoso|24060123140089|API & Push Notif|Integrasi REST API<br>(Axios/Fetch),<br>manajemen error|30%|



||response, serta<br>konfigurasi||
|---|---|---|
||Firebase Cloud||
||Messaging (FCM).||
|**Total Beban Kerja**||**100%**|



## **2. Arsitektur Sistem & Alur Kerja Per Fitur (Sprint)** 

### **2.1 Arsitektur Umum Sistem** 

_Sertakan diagram blok sederhana yang menggambarkan hubungan antara Aplikasi Mobile, Local Storage, Backend API, dan Layanan Pihak Ketiga (seperti Firebase, Maps, atau Hardware Sensor)._ 

[Aplikasi Mobile] <---> [Local Storage (MMKV / AsyncStorage)] | +---> [REST API / Backend Server] <---> [Database] | +---> [Firebase Cloud Messaging (Push Notification)] 

### **2.2 Rincian Fitur / Sprint** 

#### **Fitur 1: [Nama Fitur / Sprint 1 — Contoh: Autentikasi & Manajemen Sesi]** 

- **Deskripsi Sistem:** Fitur ini menangani proses masuk (login) pengguna ke dalam aplikasi menggunakan akun terdaftar. Sistem memvalidasi format email dan kata sandi di sisi client sebelum mengirimkannya ke server. Jika otentikasi berhasil, server mengembalikan Access Token yang disimpan secara lokal untuk mengakses endpoint terproteksi. 

- **Flowchart Fitur 1:** Tempelkan gambar diagram alir (flowchart) untuk fitur ini pada kotak di bawah (menunjukkan titik mulai, input pengguna, pemanggilan API, percabangan kondisi berhasil/gagal, hingga tampilan akhir). 

_[Tempelkan Gambar Flowchart Fitur 1 di Sini]_ 

_(Alur: Mulai -> Input Form -> Validasi Lokal -> Hit Endpoint POST /login -> Cek Status 200 -> Simpan Token / Tampilkan Error -> Selesai)_ 

**Fitur 2: [Nama Fitur / Sprint 2 — Contoh: Pengiriman Laporan & Notifikasi]** 

- **Deskripsi Sistem:** [Jelaskan tujuan fitur, aktor yang terlibat, logika bisnis, serta mekanisme penanganan saat offline atau gagal koneksi.] 

- **Flowchart Fitur 2:** [Tempelkan gambar flowchart untuk Fitur 2 di bawah bagian ini. Tambahkan sub-bagian Fitur 3, Fitur 4, dst. sesuai jumlah fitur utama aplikasi.] 

## **3. Dokumentasi API & Contoh Response Endpoint** 

**Catatan Pengisian:** Dokumentasikan seluruh endpoint utama yang dikonsumsi oleh aplikasi mobile. Sertakan struktur JSON asli dari hasil pengujian (Postman / Log Console). 

### **3.1 Endpoint Autentikasi Pengguna (Login)** 

- **Method & URL:** POST /api/v1/auth/login 

- **Headers:** Content-Type: application/json | Accept: application/json 

##### **Contoh Request Body (JSON):** 

{ "email": "mahasiswa@students.undip.ac.id", "password": "PasswordRahasia123" } 

##### **Contoh Response Sukses (200 OK):** 

{ "status": "success", "message": "Login berhasil", "data": { "user": { "id": 102, "nama": "Andi Pratama", "nim": "24060123120001", "role": "mahasiswa" }, "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...", "token_type": "Bearer", "expires_in": 3600 } } 

**Penjelasan Atribut:** access_token disimpan ke penyimpanan lokal untuk digunakan pada header otorisasi permintaan berikutnya. 

##### **Contoh Response Gagal (401 Unauthorized):** 

{ "status": "error", "message": "Email atau kata sandi yang Anda masukkan salah.", "errors": null } 

**Penanganan di Aplikasi Mobile:** Aplikasi menangkap kode status 401, menghentikan indikator loading, dan menampilkan Toast/Alert berisi teks dari atribut message. 

### **3.2 Endpoint Mengambil Daftar Data (Get Items)** 

- **Method & URL:** GET /api/v1/items?page=1&limit=10 

- **Headers:** Authorization: Bearer <access_token> | Accept: application/json 

##### **Contoh Response Sukses (200 OK):** 

{ "status": "success", "message": "Data berhasil dimuat", "meta": { "current_page": 1, "total_pages": 3, "total_items": 25 }, "data": [ { "id": "ITM-001", "judul": "Sensor Suhu Ruang Server", "nilai": 24.5, "satuan": "Celcius", "updated_at": "2026-11-29T10:15:00Z" } ] } 

_(Salin blok format di atas untuk endpoint lain seperti POST tambah data, PUT/PATCH ubah data, dan DELETE hapus data)._ 

## **4. Bukti Implementasi & Pengujian Singkat** 

### **4.1 Tangkapan Layar (Screenshot) Antarmuka Aplikasi** 

_Sajikan screenshot hasil running di emulator/perangkat fisik secara berdampingan atau berurutan sesuai alur fitur._ 

|**Layar Login**|**Layar Dashboard Utama**|**Layar Detail / Input Data**|
|---|---|---|
|_[Tempel Screenshot 1]_|_[Tempel Screenshot 2]_|_[Tempel Screenshot 3]_|



### **4.2 Checklist Pengujian Fungsional** 

|**No**|**Fitur yang Diuji**|**Skenario Pengujian**|**Hasil yang Diharapkan**|**Status**|
|---|---|---|---|---|
|1|Login Pengguna|Mengisi email &<br>password valid lalu<br>menekan tombol<br>Masuk.|Mendapat response 200<br>OK, token tersimpan,<br>berpindah ke<br>Dashboard.|[<br>] Berhasil<br>✓|
|2|Validasi Login|Mengisi password salah<br>lalu menekan tombol<br>Masuk.|Mendapat response<br>401, muncul pesan<br>error di layar.|[<br>] Berhasil<br>✓|
|3|Muat Data Utama|Membuka halaman<br>Dashboard saat koneksi<br>internet aktif.|Daftar data tampil<br>sesuai JSON GET<br>/api/v1/items.|[<br>] Berhasil<br>✓|



|4<br>Push Notification|Mengirim notifikasi uji|Notifikasi muncul di|[<br>] Berhasil<br>✓|
|---|---|---|---|
||coba dari Firebase|system tray perangkat.||
||Console saat aplikasi di<br>background.|||



