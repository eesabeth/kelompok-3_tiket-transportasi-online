# Final Project Pemroraman Web Kelompok 3

## Anggota Kelompok
| Nama | NRP |
|---|---|
| Muhamad Sabilil Haq | 5027251041 |
| Elisabeth La Satta Sitorus | 5027251039 |
| Nadia Iqlima | 5027251108 |
| Muhammad Atallah M | 5027251071 |

# Lintas: Pemesanan tiket kereta dan bus antarkota di Pulau Jawa

Lintas adalah aplikasi pemesanan tiket kereta dan bus antarkota. Penumpang bisa naik dan turun di titik mana pun di sepanjang rute, memilih kursi dari denah, membayar dengan transfer dan unggah bukti, lalu mendapat e-tiket setelah admin memverifikasi pembayaran. Pembayaran, jadwal, dan sebagian harga adalah **simulasi**, dan tidak ada tiket yang benar-benar dijual.

- [Analisis singkat](#analisis-singkat)
- [Alur status pemesanan](#alur-status-pemesanan)
- [ERD](#erd)
- [Fitur utama](#fitur-utama)
- [Menjalankan dari nol](#menjalankan-dari-nol)
- [Screenshot](#screenshot)
- [Pengujian](#pengujian)
- [Catatan simulasi dan keterbatasan](#catatan-simulasi-dan-keterbatasan)
- [Kontribusi](#kontribusi)
- [Dokumen lain](#dokumen-lain)

## Denah kursi perempuan

Pilih jenis kelamin saat mendaftar. Akun penumpang lama mendapat formulir **Lengkapi profil** sekali setelah masuk. Login berikutnya cukup memakai email dan kata sandi. Aplikasi memakai data yang diisi sendiri tanpa verifikasi identitas.

Pada halaman detail perjalanan, bagian **Pilih kursi** menampilkan tanda ♀ berwarna merah muda untuk akun perempuan. Kursi tersebut sudah terisi dan tidak dapat dipilih. Akun laki-laki dan tamu melihat semua kursi terisi dengan tanda silang abu-abu. Backend hanya mengirim daftar kode `kursiPerempuan` untuk akun perempuan dan segmen yang beririsan dengan pesanan aktif.

Jenis kelamin penumpang pertama otomatis mengikuti profil. Sesuaikan jika memesan untuk orang lain. Isi data setiap penumpang tambahan. Pesanan lama tanpa data jenis kelamin tetap netral.

### Memperbarui proyek yang sudah berjalan

Simpan konfigurasi `backend/.env` dan folder bukti pembayaran dari proyek lama. Dari folder `backend` jalankan perintah berikut dengan database Lintas yang sudah ada.

```bash
npm ci
npx prisma migrate deploy
npx prisma generate
npm run dev
```

Di terminal kedua, buka folder `frontend` lalu jalankan `npm ci` dan `npm run dev`. Buka http://localhost:5173. **Hindari `db:reset` dan seed pada database lama** karena keduanya mengosongkan data. Untuk menguji tanpa seed, pesan satu kursi sebagai penumpang perempuan lalu bandingkan perjalanan dan segmen yang sama dari dua akun.

Pada database demo baru, lihat bus **Sugeng Rahayu Ekonomi AC** dari Terminal Purabaya ke Terminal Giwangan atau kereta **Arjuno** dari Surabaya Gubeng ke Malang. Pilih sehari setelah tanggal seed. Bandingkan akun `rani@demo.id` dan `bayu@demo.id` dengan kata sandi `penumpang123`.

## Analisis singkat

**Pengguna**

| Peran | Yang dilakukan |
|---|---|
| Penumpang | Mencari perjalanan per kota atau per titik, memesan untuk 1–4 orang dengan memilih kursi setiap orang, mengunggah bukti transfer, membatalkan, dan melihat e-tiket |
| Admin | Memverifikasi bukti bayar (terima atau tolak dengan alasan), mengelola master data (titik, layanan beserta rutenya, jadwal perjalanan), dan memantau dashboard |
| Sistem | Menandai pemesanan kedaluwarsa (lewat batas bayar) dan selesai (lewat waktu turun) setiap 60 detik |

**Masalah**

- Aplikasi tiket biasanya hanya menampilkan perjalanan dari stasiun ke stasiun. Pengguna sering tidak tahu rute lengkap yang dilewati, dan tidak tahu harus naik atau turun di stasiun/terminal mana untuk tujuan sebenarnya (misalnya "ITS" atau "Malioboro").
- Pembayaran manual (transfer + bukti) rawan konflik: kursi terjual melebihi kapasitas, satu kursi dipakai dua orang, persetujuan ganda, dan pembatalan yang bertabrakan.
- Pada perjalanan jarak jauh atau perjalanan malam menggunakan bus dan kereta, penumpang perempuan sering merasa cemas atau kurang nyaman jika duduk bersebelahan dengan penumpang asing yang tidak diketahui jenis kelaminnya.

**Hasil yang diharapkan**

- Penumpang bisa memesan **segmen** mana pun di sepanjang rute (naik dan turun di tengah). Penumpang juga bisa memilih kursi dari denah, melihat rute lengkap di daftar dan peta, dan mendapat saran titik naik/turun dari nama tempat.
- Kursi tidak pernah terjual melebihi kapasitas pada segmen mana pun. Satu kursi tidak pernah dipakai dua penumpang pada segmen yang tumpang-tindih. Setiap perubahan status tercatat di log. Semua aturan ini ditegakkan di backend, di dalam transaksi basis data.
- Pada halaman detail perjalanan, bagian **Pilih kursi** menampilkan tanda ♀ berwarna merah muda untuk akun perempuan. Kursi tersebut sudah terisi dan tidak dapat dipilih. Akun laki-laki dan tamu melihat semua kursi terisi dengan tanda silang abu-abu. Backend hanya mengirim daftar kode `kursiPerempuan` untuk akun perempuan dan segmen yang beririsan dengan pesanan aktif. Jenis kelamin penumpang pertama otomatis mengikuti profil. Sesuaikan jika memesan untuk orang lain. Isi data setiap penumpang tambahan. Pesanan lama tanpa data jenis kelamin tetap netral.

## Alur status pemesanan

Tujuh status dengan satu percabangan keputusan: verifikasi admin.

```mermaid
stateDiagram-v2
    [*] --> MENUNGGU_PEMBAYARAN: penumpang memesan, kursi langsung dipegang
    MENUNGGU_PEMBAYARAN --> MENUNGGU_VERIFIKASI: penumpang unggah bukti, sebelum batas bayar
    MENUNGGU_PEMBAYARAN --> KEDALUWARSA: sistem, lewat batas bayar
    MENUNGGU_PEMBAYARAN --> DIBATALKAN: penumpang membatalkan
    state verifikasi <<choice>>
    MENUNGGU_VERIFIKASI --> verifikasi: admin memeriksa bukti
    verifikasi --> DIKONFIRMASI: terima, sebelum waktu naik, kode tiket terbit
    verifikasi --> DITOLAK: tolak dengan alasan
    DIKONFIRMASI --> SELESAI: sistem atau admin, setelah waktu turun
    DIKONFIRMASI --> DIBATALKAN: penumpang, sebelum waktu naik
    SELESAI --> [*]
    DITOLAK --> [*]
    DIBATALKAN --> [*]
    KEDALUWARSA --> [*]
```

- **Kursi.** MENUNGGU_PEMBAYARAN, MENUNGGU_VERIFIKASI, DIKONFIRMASI, dan SELESAI memakai kursi. DITOLAK, DIBATALKAN, dan KEDALUWARSA melepasnya.
- **Transisi lain** ditolak backend dengan `409`.
- **Terima** berjalan dalam satu transaksi:
  1. mengunci baris perjalanan (`SELECT … FOR UPDATE`);
  2. memeriksa ulang status, waktu naik, dan kursi;
  3. mengubah status;
  4. menerbitkan kode tiket untuk setiap penumpang;
  5. menulis log.

  Kalau satu langkah gagal, semuanya dibatalkan (rollback).


## ERD

11 tabel (PostgreSQL + Prisma 7):

- **Induk–detail:** Pemesanan → Penumpang, Layanan → RuteTitik.
- **Many-to-many lewat tabel penghubung:** Layanan ↔ Titik (RuteTitik), Landmark ↔ Titik (LandmarkTitik).

Diagram di bawah adalah salinan [docs/ERD.md](docs/ERD.md), yang juga berisi tabel enum dan penjelasan kolom. `npx tsx scripts/cek-data.ts` gagal kalau ERD berbeda dengan `schema.prisma` atau salinan ini berbeda dengan docs/ERD.md.

```mermaid
erDiagram
    User {
        int id PK
        string nama
        string email UK
        string passwordHash
        JenisKelamin jenisKelamin "nullable"
        Role role
        datetime createdAt
    }
    Operator {
        int id PK
        string nama UK
        JenisTransportasi jenis
    }
    Titik {
        int id PK
        string nama "UK (jenis, nama, kota)"
        string kode "nullable"
        JenisTitik jenis "UK (jenis, nama, kota)"
        string kota "UK (jenis, nama, kota)"
        string wilayah "nullable, index"
        float lat "nullable"
        float lng "nullable"
        boolean koordinatPusatArea
        datetime createdAt
    }
    Layanan {
        int id PK
        int operatorId FK
        JenisTransportasi jenis
        string nama
        string nomor "nullable"
        string_array kelasTersedia
        string statusData
        string_array sumber
        string catatan "nullable"
        boolean aktif
    }
    RuteTitik {
        int id PK
        int layananId FK "UK (layananId, urutan), UK (layananId, titikId)"
        int titikId FK
        int urutan
        boolean bisaNaik
        boolean bisaTurun
        string geometriKeBerikutnya "nullable, encoded polyline ke titik berikutnya"
    }
    Perjalanan {
        int id PK
        int layananId FK "index (layananId, waktuBerangkat)"
        string kelas
        datetime waktuBerangkat
        int durasiMenit
        int kapasitas "kapasitas denah: KERETA 360, BUS 30"
        int hargaPenuh
        SumberData sumberJadwal
    }
    Pemesanan {
        int id PK
        string kode UK
        int userId FK
        int perjalananId FK "index (perjalananId, status)"
        int asalTitikId FK
        int tujuanTitikId FK
        int asalUrutan
        int tujuanUrutan
        datetime waktuNaik "index"
        datetime waktuTurun
        int jumlahPenumpang
        int hargaPerOrang
        int totalHarga
        StatusPemesanan status "index"
        datetime batasBayar
        string buktiBayarPath "nullable"
        datetime buktiDiunggahPada "nullable"
        string alasanPenolakan "nullable"
        datetime createdAt
        datetime updatedAt
    }
    Penumpang {
        int id PK
        int pemesananId FK
        string nama
        JenisKelamin jenisKelamin "nullable"
        string nomorIdentitas
        string kodeKursi "mis. 2-15C (kereta) atau 7C (bus)"
        string kodeTiket UK "nullable"
    }
    LogStatus {
        int id PK
        int pemesananId FK
        StatusPemesanan dariStatus "nullable"
        StatusPemesanan keStatus
        string aksi
        int olehUserId FK "nullable = sistem"
        string catatan "nullable"
        datetime createdAt
    }
    Landmark {
        int id PK
        string nama
        string_array alias
        string kota
        string wilayah "nullable"
        string kategori
        float lat "nullable"
        float lng "nullable"
    }
    LandmarkTitik {
        int landmarkId PK, FK
        int titikId PK, FK
        int peringkat
        string keterangan "nullable"
        string geometriJalan "nullable"
        float jarakJalanKm "nullable"
        int durasiMenit "nullable"
        string sumberRute "nullable"
        ModaRute modaRute "nullable, BERKENDARA atau JALAN_KAKI"
    }

    Operator ||--o{ Layanan : "mengoperasikan"
    Layanan ||--|{ RuteTitik : "punya rute (cascade)"
    Titik ||--o{ RuteTitik : "dilewati"
    Layanan ||--o{ Perjalanan : "dijadwalkan"
    User ||--o{ Pemesanan : "memesan"
    Perjalanan ||--o{ Pemesanan : "dipesan"
    Titik ||--o{ Pemesanan : "asal (asalTitik)"
    Titik ||--o{ Pemesanan : "tujuan (tujuanTitik)"
    Pemesanan ||--|{ Penumpang : "berisi"
    Pemesanan ||--|{ LogStatus : "riwayat status"
    User |o--o{ LogStatus : "pelaku (null = sistem)"
    Landmark ||--o{ LandmarkTitik : "disarankan (cascade)"
    Titik ||--o{ LandmarkTitik : "titik rekomendasi"
```

## Fitur utama

- **Pencarian per wilayah.** Asal dan tujuan boleh berupa wilayah kota besar, misalnya "Surabaya". Wilayah memakai `Titik.wilayah`, bukan nama kota administratif, karena semua titik bus "Surabaya" ada di Kabupaten Sidoarjo. Bisa juga berupa titik tertentu atau nama tempat. Tanggal berarti tanggal **naik** penumpang (WIB).
- **Segmen naik/turun.** Penumpang boleh naik dan turun di titik mana pun di sepanjang rute yang mengizinkannya. Harga dihitung proporsional terhadap panjang segmen. Sisa kursi dihitung per segmen, jadi kursi yang sama bisa dijual lagi di segmen yang tidak tumpang-tindih.
- **Pilih kursi.** Denah 2-2 dipakai untuk kereta (3 gerbong × 30 baris × 4 = 360 kursi) dan bus (30 kursi, dengan kursi supir). Kursi dikunci sejak dipesan. Tamu bisa melihat denah dalam mode baca saja. Kalau kursi diambil orang lain lebih dulu, pesannya ramah, misalnya "Gerbong 2 kursi 15C baru saja dipesan…".
- **Peta rute yang menyusuri rel dan jalan.** Peta Leaflet dengan tile OpenStreetMap. Garis rute kereta mengikuti rel OpenStreetMap, dan garis bus mengikuti jalan hasil routing OSRM. Keduanya dihitung **sekali** oleh script lalu disimpan di data. Segmen penumpang disorot, dan timeline rute menandai titik naik dan turun.
- **Saran naik/turun dari tempat.** Bagian "Mau ke daerah mana?" dan autocomplete Asal/Tujuan menerima nama tempat dari 89 landmark lokal (kampus, wisata, pusat kota) dan dari geocoder Photon (komoot) untuk tempat lain. Hasilnya berupa stasiun dan terminal terdekat. Titik ≤ 1 km garis lurus didahulukan, sisanya diurutkan menurut jarak rute. Jarak dan durasi ditampilkan sebagai "±x km · ±y menit jalan kaki" atau "… berkendara". Kolom Asal hanya menyarankan titik yang bisa dipakai **naik**, dan kolom Tujuan titik untuk **turun**.
- **Verifikasi admin.** Admin melihat bukti bayar, lalu bisa:
  - **Terima:** kode tiket terbit untuk setiap penumpang.
  - **Tolak:** wajib dengan alasan.
  - **Tandai selesai.**

  Dua admin yang menekan Terima bersamaan aman: tepat satu yang berhasil.
- **Dashboard.** Rekap per status, per jenis transportasi, pendapatan terkonfirmasi, antrean verifikasi, dan okupansi tertinggi. Dashboard memakai filter yang sama persis dengan daftar pemesanan admin, termasuk pencarian teks, dan diperbarui otomatis tiap 10 detik.
- **CRUD master data:** titik, layanan beserta rute dan izin naik/turun, serta jadwal perjalanan. Data yang sudah dipakai pemesanan tidak bisa diubah sembarangan (`409` dengan penjelasan).
- **Bahasa Indonesia dan WIB.** Format `Rp910.000`, jam `06.10`, tanggal `Sab, 19 Des 2026`. Semua jam bermakna WIB apa pun zona waktu server.

**Teknologi**

| Bagian | Teknologi |
|---|---|
| Backend | Node.js 22, TypeScript, Express 5, Prisma 7 (PostgreSQL, `@prisma/adapter-pg`), zod 4, JWT, bcrypt, multer |
| Frontend | React 19, React Router 8, Tailwind CSS 4, Vite 8, Leaflet 1.9 (tanpa react-leaflet). Data diambil dengan Fetch API + `useState`/`useEffect` |
| Lint | oxlint |

## Menjalankan dari nol

### 1. Prasyarat

- **Node.js 22** dan npm 10 (diuji dengan Node 22.22.2 dan npm 10.9.7).
- **Satu database PostgreSQL**. Pengembangan memakai [Neon](https://neon.tech). Postgres lokal juga bisa dipakai.
- **Internet**, untuk tile peta OpenStreetMap dan pencarian tempat Photon di browser dan backend. Aplikasi lain tetap jalan tanpa internet.

### 2. Ambil kode dan pasang dependensi

```bash
git clone <url-repo> lintas
cd lintas
cd backend && npm install
cd ../frontend && npm install
```

### 3. Isi `backend/.env`

Salin contohnya, lalu isi:

```bash
cd backend
cp .env.example .env
```

| Variabel | Isi |
|---|---|
| `DATABASE_URL` | URL database dev, misalnya `postgresql://user:password@host/neondb?sslmode=require` |
| `JWT_SECRET` | String acak panjang, misalnya hasil `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `BATAS_BAYAR_MENIT` | `60`, lama waktu bayar setelah memesan |
| `PORT` | `3000`. Proxy Vite mengarah ke port ini |
| `UPLOAD_DIR` | `uploads`, folder bukti bayar relatif terhadap folder `backend`. Folder ini tidak masuk git |
| `PHOTON_URL` (opsional) | Default `https://photon.komoot.io/api` |

**`sslmode`:**

- **Neon:** wajib `sslmode=require`. Pakai URL **tanpa pooler**, karena transaksi memakai `SELECT … FOR UPDATE`.
- **Postgres lokal tanpa SSL:** hapus parameter `sslmode`.
- **Peringatan `SECURITY WARNING: The SSL modes 'prefer', 'require', and 'verify-ca' are treated as aliases for 'verify-full'`** yang dicetak driver `pg` saat seed hanya pemberitahuan. Koneksi tetap memverifikasi sertifikat.

`.env` dibaca dari folder `backend`, bukan dari folder tempat perintah dijalankan, dan tidak pernah di-commit.

### 4. Siapkan database

Semua perintah dijalankan di folder `backend`:

```bash
npx prisma migrate deploy   # terapkan migrasi ke DATABASE_URL
npx prisma generate         # buat Prisma Client (folder src/generated tidak di-commit)
npm run db:reset            # isi data demo ke DATABASE_URL
```

`npm run db:reset` = `prisma migrate deploy && prisma generate && prisma db seed`:

- **Kosongkan dulu.** Seed **mengosongkan** 11 tabel aplikasi di `DATABASE_URL` lalu mengisinya ulang.
- **Jalankan sebelum demo.** Jadwal dibuat relatif terhadap tanggal hari ini (H−3 sampai H+13), jadi jalankan ulang setiap hari demo.

### 5. Jalankan

Dua terminal:

```bash
cd backend && npm run dev     # API di http://localhost:3000 (job sistem aktif tiap 60 detik)
cd frontend && npm run dev    # aplikasi di http://localhost:5173 (proxy /api → :3000)
```

Buka http://localhost:5173.

**Akun demo** (setelah `db:reset`):

| Peran | Email | Kata sandi |
|---|---|---|
| Admin | `admin@demo.id` | `admin123` |
| Penumpang laki-laki | `sabil@demo.id` | `penumpang123` |
| Penumpang perempuan | `rani@demo.id` | `penumpang123` |
| Penumpang laki-laki | `bayu@demo.id` | `penumpang123` |

Data demo berisi:

- 40 layanan kereta dan 56 layanan bus (sudah termasuk arah kebalikan);
- 193 titik;
- 1.972 jadwal perjalanan;
- 89 landmark;
- 41 pemesanan di semua status;
- antara lain satu bus "hampir penuh" besok dan lima bukti bayar di antrean verifikasi.

### Perintah lain

| Perintah | Kegunaan |
|---|---|
| `cd backend && npm run typecheck` | Pemeriksaan TypeScript backend |
| `cd backend && npx tsx scripts/cek-data.ts` | Memeriksa `data/*.json`, ERD, dan salinannya di README. Tambah `--landmark` untuk pratinjau saran turun |
| `cd backend && npx prisma studio` | Melihat isi database dev |
| `cd frontend && npm run build` | Build produksi ke `frontend/dist` |
| `cd frontend && npm run lint` | oxlint |

## Screenshot

Beranda dengan form pencarian (Kereta/Bus, asal, tujuan, tanggal, jumlah penumpang):

![Beranda](docs/screenshots/readme/beranda.png)

Hasil pencarian Surabaya → Yogyakarta:

![Hasil pencarian](docs/screenshots/pengujian/a2-hasil-cari.png)

Detail perjalanan: segmen penumpang, harga segmen, sisa kursi, rute lengkap, dan peta yang menyusuri rel:

![Detail perjalanan dan peta](docs/screenshots/readme/detail-perjalanan-peta.png)

Pilih kursi dari denah, lalu isi data penumpang:

![Pilih kursi](docs/screenshots/pengujian/a3-pilih-kursi-isi-penumpang.png)

"Mau ke daerah mana?": saran titik turun dekat ITS beserta rute jalan atau jalan kaki:

![Saran titik turun dekat ITS](docs/screenshots/readme/saran-turun-its.png)

Autocomplete Asal dengan nama tempat, yang menampilkan stasiun untuk **naik** dekat tempat itu:

![Autocomplete Asal](docs/screenshots/saran-turun/10-form-asal-kereta-desktop.png)

Admin memverifikasi bukti bayar:

![Verifikasi admin](docs/screenshots/pengujian/a7-admin-verifikasi.png)

E-tiket dengan gerbong dan kursi, di desktop dan HP:

![E-tiket](docs/screenshots/pengujian/a9-e-tiket-desktop.png)

<img src="docs/screenshots/pengujian/a9-e-tiket-hp.png" alt="E-tiket di HP" width="300">

Dashboard admin:

![Dashboard](docs/screenshots/fase-g/dashboard-desktop.png)

Screenshot bukti pengujian ada di `docs/screenshots/pengujian/`.

## Pengujian

Bukti tiga skenario uji brief ada di **[docs/PENGUJIAN.md](docs/PENGUJIAN.md)**:

1. **Alur berhasil** lewat UI: cari → pilih kursi → pesan → unggah bukti → admin terima → e-tiket. Data tersimpan dibuktikan dengan Prisma Studio.
2. **Negative case:** kursi sudah diambil orang lain, persetujuan ulang, dan NIK ganda.
3. **Dashboard sesuai data.** Rekap dicocokkan dengan semua halaman daftar pemesanan yang memakai filter sama.

## Catatan simulasi dan keterbatasan

**Simulasi**

- **Pembayaran.** Transfer manual dengan unggah bukti (jpg/png/pdf ≤ 2 MB). Tidak ada payment gateway dan tidak ada uang yang berpindah.
- **Harga segmen.** `hargaPerOrang = max(bulatkeRibuan(hargaPenuh × (urutanTurun − urutanNaik) / (jumlahTitik − 1)), bulatkeRibuan(hargaPenuh × 0,3))`. Harga ini proporsional terhadap **jumlah titik** yang dilewati, bukan jarak. Harga minimum 30% dari harga penuh.
- **Perkiraan jam.** Jam di titik urutan `u` = `waktuBerangkat + durasi × (u − 1) / (jumlahTitik − 1)`, dan selalu diberi label "perkiraan" di UI. Interpolasi per urutan tidak memperhitungkan jarak. Akibatnya bus yang titiknya menumpuk di kota tujuan terlihat tiba terlalu cepat di titik pertama kota itu.
- **Jadwal.** Jam berangkat diambil dari data riset kalau ada. Kalau tidak ada, jam berangkat disimulasikan secara deterministik. Satu keberangkatan per hari per kelas, H−3 sampai H+13 dari tanggal seed.
- **Durasi relasi.** Diambil dari `data/durasi-relasi.json`:
  - **Kereta:** 11 relasi bersumber.
  - **Bus:** 25 relasi; 8 bersumber (3 di antaranya hanya sebagian), 17 **perkiraan** dari layanan sebanding atau dari jarak.
- **Jam Budiman.** Jam 15.30 milik Budiman sebenarnya jam di Terminal Leuwipanjang (urutan 2), bukan di titik pertama. Data ini sengaja tidak dikoreksi.
- **Denah kursi seragam 2-2.** Kereta selalu 3 gerbong × 30 baris × 4 kursi (360), dan bus selalu 30 kursi, apa pun kelas dan rangkaiannya.
- **Zona waktu.** Semua tanggal dan jam bermakna WIB (`Asia/Jakarta`), apa pun zona waktu server. Tanggal di pencarian dan filter berarti tanggal naik penumpang.

**Sumber data** (rinciannya di [data/README.md](data/README.md); semua asumsi tercatat di field `catatan` setiap entri)

| Data | Sumber |
|---|---|
| Rute kereta | Wikipedia (id/en, sebagian besar Gapeka 2025), keretaapikita, dan berita. Nama KA dan stasiun disesuaikan dengan Access by KAI per 7 Des 2026 |
| Rute bus | Berita (JawaPos, detik, Antara), Wikipedia, Mojok, situs PO, jadwalbis |
| Koordinat titik | Wikipedia, OpenStreetMap, dan pusat area wilayah |
| Durasi relasi | Sumber web per relasi, atau "perkiraan" beserta alasannya |
| Landmark (89) | Koordinat dari artikel id.wikipedia, Wikidata, atau OpenStreetMap (Nominatim) |
| Geometri rute | Kereta: jaringan rel OpenStreetMap (Overpass API), dihitung jalur terpendeknya. Bus: OSRM demo (profil mobil). Diambil sekali oleh script, disimpan di `data/geometri-rute.json` |
| Rute landmark–titik | OSRM demo (berkendara). Untuk pasangan ≤ 1,5 km juga OSRM FOSSGIS (jalan kaki). Diambil sekali, disimpan di `data/rute-landmark.json` |
| Tempat lain | Photon (komoot), dipanggil saat aplikasi dipakai. Hasil Photon hanya mendapat jarak garis lurus |

**Keterbatasan**

- **Koordinat `[PUSAT AREA]`.** 65 titik bus berupa nama kota/kecamatan memakai koordinat pusat wilayah, bukan tempat naik yang persis. Titik ini tidak pernah disarankan sebagai titik naik/turun.
- **Koordinat `[PERKIRAAN]`.** 7 titik memakai lokasi terdekat yang disebut sumber.
- **Jalur di peta bukan jalur resmi operator.** Bus mengikuti rute mobil tercepat OSRM. Lima segmen bus yang menyentuh titik pusat area tercatat sebagai "dicurigai". Dua segmen tanpa koordinat (sekitar Sumber Arta) digambar sebagai garis lurus putus-putus.
- **Stasiun KRL tidak ada di data.** Hanya stasiun kereta antarkota yang tercakup. Contohnya Universitas Indonesia (Depok) hanya mendapat Jatinegara (±17 km).
- **Jarak dan durasi saran adalah perkiraan.** Berkendara memakai waktu mobil tanpa macet. Jalan kaki dihitung ±5 km/jam.
- **Peta dan Photon butuh internet.** Tanpa internet:
  - peta tidak menampilkan tile;
  - grup "Tempat lain" menampilkan pesan gagal;
  - landmark lokal, pencarian, dan pemesanan tetap berfungsi.
- **Data riset per 7 Des 2026.** Selisih 1–3 stasiun kecil per KA masih mungkin.

## Kontribusi

Aplikasi dibagi menjadi empat bagian ujung-ke-ujung (halaman → API → validasi → aturan bisnis → tabel).

| Nama | NRP | Bagian yang dikerjakan | File utama |
|---|---|---|---|
| Muhamad Sabilil Haq | 5027251041 | **C.** Pemesanan, alur status dan percabangan, transaksi Terima dengan log dan rollback, unggah bukti, job sistem | `backend/src/services/pemesanan.ts`, `backend/src/domain/transisi.ts`, `backend/src/domain/kunci.ts`, `backend/src/jobs/sistem.ts`, `frontend/src/pages/DetailPemesanan.tsx`, `frontend/src/pages/admin/DetailPemesananAdmin.tsx` |
| Elisabeth La Satta Sitorus | 5027251039 | **A.** Akun dan peran (JWT), master data titik/layanan/perjalanan, CRUD admin, dropdown dari backend | `backend/src/services/auth.ts`, `backend/src/middleware/auth.ts`, `backend/src/services/titik.ts`, `backend/src/services/layanan.ts`, `backend/src/services/perjalananAdmin.ts`, `frontend/src/lib/auth.tsx`, `frontend/src/pages/admin/Form*.tsx` |
| Nadia Iqlima | 5027251108 | **B.** Pencarian, kursi per segmen, denah kursi, harga segmen, peta rute | `backend/src/services/pencarian.ts`, `backend/src/services/rute.ts`, `backend/src/domain/kursi.ts`, `backend/src/domain/denah.ts`, `frontend/src/pages/HasilCari.tsx`, `frontend/src/pages/DetailPerjalanan.tsx`, `frontend/src/components/peta/PetaRute.tsx` |
| Muhammad Atallah M | 5027251071 | **D.** Daftar pemesanan (cari, filter, urutan, paginasi), dashboard admin, saran tujuan, seed | `backend/src/services/filterPemesanan.ts`, `backend/src/services/dashboard.ts`, `backend/src/services/lokasi.ts`, `backend/prisma/seed.ts`, `frontend/src/pages/admin/Dashboard.tsx`, `frontend/src/components/pemesanan/HalamanDaftarPemesanan.tsx` |

## Dokumen lain

| Dokumen | Isi |
|---|---|
| [docs/ERD.md](docs/ERD.md) | ERD lengkap dengan enum dan penjelasan kolom |
| [docs/PENGUJIAN.md](docs/PENGUJIAN.md) | Bukti tiga skenario uji |
| [data/README.md](data/README.md) | Sumber dan keterbatasan data riset |
