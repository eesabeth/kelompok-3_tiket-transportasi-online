# ERD — Lintas

Diagram dibuat dari `backend/prisma/schema.prisma` (SPEC §2). 11 tabel, PostgreSQL + Prisma 7.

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

## Enum

| Enum | Nilai |
|---|---|
| `Role` | PENUMPANG, ADMIN |
| `JenisKelamin` | PEREMPUAN, LAKI_LAKI |
| `JenisTransportasi` | KERETA, BUS |
| `JenisTitik` | STASIUN, TERMINAL, AGEN, POOL, LAINNYA |
| `StatusPemesanan` | MENUNGGU_PEMBAYARAN, MENUNGGU_VERIFIKASI, DIKONFIRMASI, SELESAI, DITOLAK, DIBATALKAN, KEDALUWARSA |
| `SumberData` | ACCESS_SCREENSHOT, SUMBER_WEB, SIMULASI |
| `ModaRute` | BERKENDARA, JALAN_KAKI |

`npx tsx scripts/cek-data.ts` (dan test `tests/unit/cek-erd.test.ts`) gagal kalau model, kolom, tipe, tanda nullable, atau nilai enum di `schema.prisma` tidak sama dengan dokumen ini.

**Induk–detail.** `Pemesanan → Penumpang`: satu pemesanan berisi 1–4 penumpang, masing-masing dengan `kodeKursi` (dipilih saat memesan) dan `kodeTiket` yang diisi saat DIKONFIRMASI. `kodeKursi` sengaja tidak unik: kursi yang sama boleh dipakai penumpang lain di segmen yang tidak tumpang-tindih, dan aturan itu ditegakkan di transaksi `POST /pemesanan` (SPEC §3.1, KEPUTUSAN #13). Denah kursi tidak disimpan di basis data; denah berasal dari satu konstanta per jenis transportasi (`backend/src/domain/denah.ts`). `Layanan → RuteTitik`: satu layanan (satu arah) punya daftar titik berurutan; RuteTitik ikut terhapus kalau layanannya dihapus (`onDelete: Cascade`).

**Many-to-many lewat tabel penghubung.** `RuteTitik` menghubungkan Layanan ↔ Titik, dengan atribut `urutan`, `bisaNaik`, dan `bisaTurun`. `LandmarkTitik` menghubungkan Landmark ↔ Titik, dengan PK gabungan `(landmarkId, titikId)` serta atribut `peringkat` (titik ≤ 1 km garis lurus lebih dulu, lalu jarak rute, cadangan garis lurus; dihitung seed), `keterangan` (opsional), dan rute dari titik ke landmark (`geometriJalan`, `jarakJalanKm`, `durasiMenit`, `sumberRute`, `modaRute`: jalan kaki untuk pasangan ≤ 1,5 km yang rutenya berhasil, selain itu berkendara; KEPUTUSAN #12, #14) untuk saran titik turun dan naik. `Landmark.wilayah` diisi seed dari `kota` untuk pencarian per kota (KEPUTUSAN #14).

Relasi lain memakai `onDelete` bawaan (Restrict): titik, layanan, atau perjalanan yang masih dipakai tidak bisa dihapus (SPEC §3.2, `MASIH_DIPAKAI`).
