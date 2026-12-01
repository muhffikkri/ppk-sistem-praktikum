# Asumsi Proses Bisnis Tambahan

Dokumen ini merangkum pembaruan asumsi proses bisnis terkait pengelolaan denda, toleransi keterlambatan, struktur laboratorium, dan keterikatan peran terhadap kelas praktikum.

## 1. Pengelolaan Denda & Toleransi Keterlambatan

- **Pengelola denda:** Denda dikelola oleh **Asisten Laboratorium (Aslab)**.
- **Keterikatan denda ke kelas:** Denda dan kebijakan toleransi keterlambatan (*grace period*) mengikat pada **kelas** (`classes`), bukan pada laboratorium (`labs`).
  - Setiap kelas dapat memiliki durasi toleransi keterlambatan masing-masing sesuai kebutuhan Asisten Praktikum (Asprak) kelas tersebut, namun penetapan dan pengelolaannya tetap dilakukan melalui **Aslab**.
- **Acuan waktu perhitungan keterlambatan:** Toleransi keterlambatan dihitung mulai dari **waktu sesi dibuka** (`openedAt`) oleh Asprak, bukan dari waktu jadwal mulai teoretis.
  - *Contoh:* Jika sesi dibuka pukul `10:11` dan toleransi keterlambatan kelas tersebut adalah `15 menit`, maka batas waktu presensi tepat waktu adalah sampai pukul `10:26`. Presensi setelah `10:26` dinyatakan terlambat.
- **Besaran nominal denda:** Besaran denda ditetapkan sebagai nilai **konstan**, sehingga nominal denda sama di setiap kelas.

## 2. Peran & Cakupan Data Laboratorium

- **Laboratorium sebagai master data lokasi:** Entitas laboratorium (`labs`) hanya menyimpan detail fisik/lokasi laboratorium, meliputi:
  - Gedung
  - Nama laboratorium
  - Titik koordinat lokasi (`latitude` dan `longitude`)
  - Radius presensi (meter)
- Laboratorium tidak lagi menjadi pengikat langsung keanggotaan kelas atau kebijakan denda.

## 3. Keterikatan Praktikan & Asisten Praktikum

- **Praktikan** dan **Asisten Praktikum (Asprak)** terikat pada **kelas praktikum** yang menjadi tanggung jawabnya (`classes.participantIds` dan `classes.assistantIds`), bukan langsung pada laboratorium.

---

## Ringkasan Dampak Struktur Data (Untuk Sinkronisasi Tim)

| Entitas | Perubahan / Penegasan |
| --- | --- |
| `labs` | Fokus hanya pada detail lokasi (gedung, nama lab, latitude, longitude, radius presensi). |
| `classes` | Menyimpan keterikatan `participantIds` (praktikan), `assistantIds` (Asprak), serta kebijakan `toleranceMinutes` per kelas yang dikelola Aslab. |
| `sessions` | Mewarisi referensi kelas (`classId`) dan batas toleransi; perhitungan keterlambatan dihitung dari `openedAt + toleranceMinutes`. |
| `fines` | Diterbitkan per kejadian keterlambatan dengan nominal konstan, terhubung ke `studentId`, `sessionId`, `classId`, dan `attendanceId`, serta dikelola oleh Aslab. |
