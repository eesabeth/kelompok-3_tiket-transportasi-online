# Pengujian Lintas

Bukti tiga skenario uji brief: (1) alur berhasil lewat UI dengan data tersimpan, (2) positive dan negative case, (3) dashboard sesuai data.

## Lingkungan

| Hal | Isi |
|---|---|
| Tanggal uji | Rab, 9 Des 2026 (WIB) |
| Data | `cd backend && npm run db:reset` tepat sebelum uji: 41 pemesanan demo |
| Aplikasi | backend `npm run dev` (port 3000, job sistem aktif tiap 60 detik), frontend `npm run dev` (port 5173) |
| Bukti data | Prisma Studio (`npx prisma studio`), tab **SQL**, ke database dev |

Langkah UI diambil dengan browser otomatis (Playwright) yang dijalankan Claude Code. Setiap langkah bisa diulang secara manual dengan akun demo `sabil@demo.id` / `penumpang123` dan `admin@demo.id` / `admin123`.

---

## Skenario 1: alur berhasil lewat UI, data tersimpan (positive case)

Cari → pilih kursi → pesan → unggah bukti → admin terima → e-tiket. Perjalanan Sancaka, Kam 10 Des 2026, Surabaya Gubeng 05.30 → Yogyakarta 09.30, 2 penumpang.

| # | Langkah | Hasil | Bukti |
|---|---|---|---|
| 1 | Masuk sebagai `sabil@demo.id`, cari Kereta wilayah Surabaya → wilayah Yogyakarta, besok, 2 orang | 10 perjalanan kereta | ![](screenshots/pengujian/a2-hasil-cari.png) |
| 2 | **Pilih** Sancaka. Di denah pilih Gerbong 2 kursi 1A dan 1B, isi nama dan NIK dua penumpang, lalu **Pesan sekarang** | Total 2 × Rp450.000 = Rp900.000. Pemesanan `TKT-8HDXS5` dibuat dengan status Menunggu pembayaran | ![](screenshots/pengujian/a3-pilih-kursi-isi-penumpang.png) |
| 3 | Unggah `contoh-bukti.png` lalu **Unggah bukti bayar** | Status Menunggu verifikasi | ![](screenshots/pengujian/a5-bukti-terunggah.png) |
| 4 | Masuk sebagai admin, buka detail `TKT-8HDXS5` | Bukti bayar, penumpang dengan gerbong dan kursi, riwayat status, tombol Terima dan Tolak | ![](screenshots/pengujian/a7-admin-verifikasi.png) |
| 5 | **Terima pembayaran** → **Ya, terima** | "Pembayaran diterima. Kode tiket sudah terbit." Status Dikonfirmasi | ![](screenshots/pengujian/a8-admin-diterima.png) |
| 6 | Penumpang memuat ulang halaman pemesanan | E-tiket dua penumpang dengan kode tiket, gerbong, dan kursi | ![](screenshots/pengujian/a9-e-tiket-desktop.png) |

### Bukti data tersimpan (Prisma Studio)

![Prisma Studio: Pemesanan join Penumpang untuk TKT-8HDXS5](screenshots/pengujian/a10-prisma-studio-pemesanan.png)

| Tabel | Isi |
|---|---|
| Pemesanan | `TKT-8HDXS5`, DIKONFIRMASI, 2 penumpang, total 900000, bukti tersimpan |
| Penumpang | Sabil `2-1A` kode tiket `QKS2TK6KN9`; Rani Pratiwi `2-1B` kode tiket `2UES764XSL` |
| LogStatus | (kosong) → MENUNGGU_PEMBAYARAN `BUAT`; → MENUNGGU_VERIFIKASI `UNGGAH_BUKTI`; → DIKONFIRMASI `TERIMA` |

---

## Skenario 2: negative case

### 2a. Kursi sudah diambil orang lain

Penumpang B membuka Sancaka yang sama dan memilih Gerbong 3 kursi 1A. Sebelum B menekan **Pesan sekarang**, Sabil memesan kursi itu lebih dulu.

- **UI:** "Gerbong 3 kursi 1A baru saja dipesan penumpang lain di segmen ini. Pilih kursi lain. Denah sudah dimuat ulang." Nama dan NIK B tetap terisi.
- **API:** `409 KURSI_TIDAK_TERSEDIA`.
- **Database:** B tidak punya pemesanan (0 record).

![](screenshots/pengujian/b1-kursi-diambil-orang-lain.png)

### 2b. Persetujuan ulang

Admin membuka detail pemesanan yang Menunggu verifikasi di dua tab. Tab pertama menerima pembayaran, lalu tab kedua (datanya sudah basi) juga menekan **Terima pembayaran**.

- **UI tab kedua:** "Tindakan ini tidak bisa dilakukan pada pemesanan yang dikonfirmasi. Pemesanan ini sudah diproses (mungkin oleh admin lain di tab lain). Data terbaru sudah dimuat."
- **API:** `409 STATUS_TIDAK_VALID`. Sisa kursi tidak berubah dan LogStatus TERIMA hanya ada 1.

![](screenshots/pengujian/b3-persetujuan-ulang-tab-kedua.png)

### 2c. NIK ganda

Sabil memesan Sancaka yang sama (segmen sama) dengan NIK penumpang pertama `TKT-8HDXS5`.

- **UI:** "Nomor identitas 3578030522926901 sudah ada di pemesanan aktif lain pada perjalanan dan segmen ini".
- **API:** `409 NIK_GANDA`.

![](screenshots/pengujian/b6-nik-ganda.png)

---

## Skenario 3: dashboard sesuai data

Dashboard admin dan daftar `/admin/pemesanan` memakai `buildFilterPemesanan()` yang sama dengan parameter yang persis sama. Rekap dashboard dibandingkan dengan hitungan dari **semua halaman** daftar.

Filter: Jenis = Kereta, Cari = "Sabil". Dashboard `/admin?jenisTransportasi=KERETA&q=Sabil`:

![](screenshots/pengujian/c-dashboard-kereta-q-sabil.png)

Daftar dengan filter yang sama, **semua halaman** (14 baris, 2 halaman):

![](screenshots/pengujian/c-daftar-kereta-q-sabil-halaman-1.png)
![](screenshots/pengujian/c-daftar-kereta-q-sabil-halaman-2.png)

| Status | Baris di halaman 1 + 2 | Angka di dashboard |
|---|---|---|
| Menunggu pembayaran | 1 | 1 |
| Menunggu verifikasi | 1 | 1 |
| Dikonfirmasi | 4 | 4 |
| Selesai | 2 | 2 |
| Ditolak | 1 | 1 |
| Dibatalkan | 2 | 2 |
| Kedaluwarsa | 3 | 3 |
| **Total** | **14** | **14** |
| Pendapatan (Dikonfirmasi + Selesai) | Rp3.332.000 | Rp3.332.000 |
