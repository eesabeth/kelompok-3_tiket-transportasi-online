# Data riset (sumber seed)

| File | Isi |
|---|---|
| `rute-kereta.json` | 20 KA antar kota Jawa. Setiap KA punya daftar stasiun pemberhentian berurutan (95 stasiun unik), beserta kode, kota, sumber, dan catatan. |
| `rute-bus.json` | 28 layanan bus di 15 pasangan kota (Surabaya, Jakarta, Bandung, Semarang, Yogyakarta, Solo, Malang, Banyuwangi). Setiap layanan punya titik berurutan (99 titik unik) dengan `jenis`, `naik`/`turun`, satu contoh jadwal, dan sumber. |
| `jadwal-contoh.json` | Jam dan harga 10 keberangkatan kereta dari screenshot Access by KAI (7 Des 2026). |
| `daftar-ka-jawa.md` | Daftar kandidat 80-an KA Jawa beserta relasinya. Ini hanya referensi, bukan sumber seed. |
| `koordinat-titik.json` | Lat/lng untuk 193 titik unik (kunci `jenis, nama, kota`), dibuat 7 Des 2026 (KEPUTUSAN #9). 192/193 berkoordinat; setiap entri punya `sumber` dan `catatan`. Lihat "Koordinat titik" di bawah. |
| `durasi-relasi.json` | Durasi relasi penuh (menit) untuk 11 KA tanpa entri `jadwal-contoh` dan 25 layanan bus tanpa jam tiba, dibuat 7–8 Des 2026 (KEPUTUSAN #10 P3). Berlaku untuk kedua arah. Lihat "Durasi relasi" di bawah. |
| `landmark.json` | 89 landmark lokal (kampus, taman, alun-alun, mal, museum, rumah sakit, wisata, pusat kota) beserta koordinat bersumber, untuk fitur saran turun; 33 dibuat 8 Des 2026, 56 ditambahkan 9 Des 2026 (KEPUTUSAN #14). Titik turun rekomendasi TIDAK ditulis di file ini: seed menghitungnya dari koordinat (SPEC §6). Lihat "Landmark" di bawah. |
| `geometri-rute.json` | Geometri jalur (encoded polyline) untuk 263 pasangan titik berurutan (137 kereta, 126 bus), dibuat 8 Des 2026 oleh `backend/scripts/geometri-rute.ts`, bukan riset manual (KEPUTUSAN #11). 261 berhasil, 2 gagal. Lihat "Geometri rute" di bawah. |
| `rute-landmark.json` | Rute jalan dari setiap titik turun rekomendasi ke landmark-nya (407 pasangan), dibuat 9 Des 2026 oleh `backend/scripts/rute-landmark.ts`, bukan riset manual (KEPUTUSAN #12). 407 berhasil, 0 gagal. Ditambah rute jalan kaki untuk 40 pasangan ≤ 1,5 km (9 Des 2026, KEPUTUSAN #14), 40 berhasil. Lihat "Rute landmark" di bawah. |

## Arti status
- `SUMBER_WEB`: hasil riset internet, belum dicocokkan manusia.
- `CEK_ACCESS`: daftar pemberhentian sudah dicocokkan di Access by KAI. Belum ada KA dengan status ini; untuk 8 KA, baru nama dan relasinya yang dicek pada 7 Des 2026.
- `CEK_REDBUS`: titik bus sudah dicocokkan dengan screenshot redBus. Belum ada layanan dengan status ini.

## Jenis titik bus
`TERMINAL`, `AGEN`, `POOL`, `LAINNYA`. `LAINNYA` dipakai untuk lounge, kota/kecamatan yang dilewati, atau naik/turun di pinggir jalan. Boleh-tidaknya naik/turun di suatu titik ditentukan oleh flag `naik`/`turun`, bukan oleh jenisnya.

## Sumber & keterbatasan
- Kereta: Wikipedia (id/en, sebagian besar berbasis Gapeka 2025), keretaapikita, dan berita. Nama KA dan stasiun disesuaikan dengan tampilan Access by KAI per 7 Des 2026 (Gapeka 2026 berlaku 1 Des 2026). Selisih 1–3 stasiun kecil per KA masih mungkin.
- Bus: berita (JawaPos, detik, Antara), Wikipedia (artikel terminal), Mojok, situs PO, dan jadwalbis (situs komunitas, sebagian besar entrinya tanpa tanggal, 2019–2024). Terminal di kota kecil sering tidak disebut sumber. Kota untuk titik `LAINNYA` sebagian besar ditentukan sendiri.
- Semua hal yang masih asumsi tercatat di field `catatan` masing-masing entri.
- Jadwal, kapasitas, dan sebagian harga di aplikasi adalah SIMULASI (lihat docs/SPEC.md §3.4 dan §4).

## Pemetaan wilayah

Pencarian per kota besar memakai `Titik.wilayah`, bukan `kota` (SPEC §4.3, KEPUTUSAN #10 P2). Aturannya satu konstanta di `backend/src/lib/wilayah.ts`: default = `kota` tanpa awalan "Kota "/"Kabupaten " (Kota Malang dan Kabupaten Malang → "Malang"); `"Belum diketahui"` → null. Pengecualian:

| Wilayah | Anggota `kota` | Titik penting di luar kota intinya (sumber lokasi) |
|---|---|---|
| Jakarta | DKI Jakarta, Kota Bekasi, Kabupaten Bekasi, Kota Tangerang | Terminal Pulo Gebang ada di Cakung, Jakarta Timur ([Wikipedia](https://id.wikipedia.org/wiki/Terminal_Pulo_Gebang)); Stasiun Bekasi di Bekasi Utara, Kota Bekasi ([Wikipedia](https://id.wikipedia.org/wiki/Stasiun_Bekasi)); Stasiun Cikarang di Cikarang Utara, Kabupaten Bekasi ([Wikipedia](https://id.wikipedia.org/wiki/Stasiun_Cikarang)); titik lewat Cibitung di Kabupaten Bekasi ([Wikipedia](https://id.wikipedia.org/wiki/Cibitung,_Bekasi)) |
| Surabaya | Kota Surabaya, Kabupaten Sidoarjo | Terminal Purabaya (Bungurasih) di Kecamatan Waru, Kabupaten Sidoarjo ([Wikipedia](https://id.wikipedia.org/wiki/Terminal_Purabaya)); Medaeng (agen Aryo Jaya, RedBus Lounge) di Kecamatan Waru, Sidoarjo ([Wikipedia](https://id.wikipedia.org/wiki/Medaeng,_Waru,_Sidoarjo)); Stasiun Waru ([Wikipedia](https://id.wikipedia.org/wiki/Stasiun_Waru)) dan Stasiun Sidoarjo ([Wikipedia](https://id.wikipedia.org/wiki/Stasiun_Sidoarjo)) |
| Bandung | Kota Bandung, Kabupaten Bandung, Kota Cimahi | Terminal Leuwipanjang di Bojongloa Kidul, Kota Bandung, melayani bus arah timur sejak 26 Juni 2026 ([Wikipedia](https://id.wikipedia.org/wiki/Terminal_Leuwipanjang)); Stasiun Cimahi di Kota Cimahi ([Wikipedia](https://id.wikipedia.org/wiki/Stasiun_Cimahi)); Stasiun Rancaekek di Kabupaten Bandung ([Wikipedia](https://id.wikipedia.org/wiki/Stasiun_Rancaekek)); titik lewat Cileunyi di Kabupaten Bandung ([Wikipedia](https://id.wikipedia.org/wiki/Cileunyi,_Bandung)) |
| Yogyakarta | Kota Yogyakarta, Kabupaten Sleman | Terminal Giwangan di Kota Yogyakarta ([Wikipedia](https://id.wikipedia.org/wiki/Terminal_Giwangan)); Terminal Jombor di Mlati, Kabupaten Sleman ([Wikipedia](https://id.wikipedia.org/wiki/Terminal_Jombor)) |
| Solo | Kota Surakarta, Kabupaten Sukoharjo | Terminal Tirtonadi di Kota Surakarta ([Wikipedia](https://id.wikipedia.org/wiki/Terminal_Tirtonadi)); Kartasura, kecamatan di Kabupaten Sukoharjo tepat di barat Solo ([Wikipedia](https://id.wikipedia.org/wiki/Kartasura,_Sukoharjo)) |

Hasil pemetaan untuk semua kota di data: `cd backend && npx tsx scripts/cek-data.ts --wilayah` (72 kota → 56 wilayah, 193 titik unik).

## Koordinat titik

`koordinat-titik.json` berisi satu entri per titik unik `(jenis, nama, kota)` dari `rute-kereta.json` (jenis STASIUN) dan `rute-bus.json`, setelah perbaikan SPEC §4.1. Diriset 7 Des 2026, diperiksa oleh `cd backend && npx tsx scripts/cek-data.ts` (semua titik punya tepat satu entri, koordinat di Pulau Jawa, sumber berupa URL, entri null punya alasan).

Metode, menurut urutan prioritas:
1. **Artikel id.wikipedia** (koordinat halaman lewat API Wikipedia): 95 stasiun (dicocokkan dengan kode stasiun di kalimat pembuka), 15 terminal.
2. **Wikidata** (properti P625) kalau artikel id.wikipedia tidak memuat koordinat: 6 terminal (Giwangan, Tanjung Priok, Jombor, Tidar, Bawen, Kalideres).
3. **OpenStreetMap** (pencarian Nominatim, URL objek OSM sebagai sumber): Terminal Kembang Joyo, RedBus Lounge Medaeng, MGK Kemayoran, Mall Cimahi, Taman Lele, Sukun, dan dua titik perkiraan.
4. **Pusat area**: 65 titik `LAINNYA` berupa nama kota/kecamatan/kelurahan memakai koordinat artikel wilayahnya di id.wikipedia, ditandai `[PUSAT AREA]`. Posisinya mewakili area, bukan tempat naik/turun yang persis.

Belum pasti (ditandai di `catatan`):
- `[PERKIRAAN]` (7 titik): Agen Aryo Jaya Medaeng, Agen Nusantara Sukun, Agen Sinar Jaya Lebak Bulus, Garasi Eka Sidoarjo, Pool DAMRI Banyuwangi (lokasi persis tidak ditemukan; dipakai desa/kelurahan/halte terdekat yang disebut sumber), serta Buntu dan Wonorejo (tafsiran nama tempat).
- **Null** (1 titik): Sumber Arta (Kota Bekasi), tidak ditemukan di Wikipedia maupun OpenStreetMap.
- Stasiun Klakah memakai artikel Stasiun Lumajang (nama baru stasiun yang sama). Stasiun Cepu: Wikipedia memberi kode CU, data rute mencatat CP.

Pemeriksaan kewajaran: jarak garis lurus antar titik berurutan di setiap rute dan titik yang menyimpang dari jalur (tidak ada yang janggal).

## Durasi relasi

`durasi-relasi.json` dipakai seed untuk menghitung jam tiba perjalanan SIMULASI (SPEC §4.5). Diperiksa oleh `cek-data` (tepat 11 KA + 25 bus, bilangan bulat 60–1800, sumber URL atau label "perkiraan").

- **Kereta (11, semua bersumber):** waktu tempuh rerata di infobox id.wikipedia (basis Gapeka 2025). Anggrek memakai tabel jadwal en.wikipedia per 1 Feb 2025 (Gambir 08.20 → Surabaya Pasarturi 16.05). Gapeka 2026 (berlaku 1 Des 2026) belum tercermin di Wikipedia, jadi selisih beberapa menit mungkin.
- **Bus (25):** 8 bersumber (Eka: Mojok; Restu: JawaPos; DAMRI: blog Banyuwangi Bagus; Budiman: Omio; Primajasa: situs resmi; Haryanto: tiket.com; Handoyo: JawaPos; Mila: JawaPos). DAMRI, Budiman, dan Mila hanya bersumber sebagian (`Sebagian perkiraan` di catatan). 17 lainnya **perkiraan**: diturunkan dari layanan sebanding di data (mis. Gunung Harta Sleeper 11 jam 5 menit, Pahala Kencana via Pantura 20 jam 25 menit) atau dari jarak dan jenis jalan; alasannya tertulis di `catatan`.
- Situs agregator (redBus, Omio, CheckMyBus, BusOnlineTicket) sering memberi angka yang bertentangan; angkanya hanya dipakai kalau menyebut PO dan trayek yang sama.

## Landmark

`landmark.json` berisi 89 landmark lokal. Diperiksa oleh `cek-data` (field wajib, kategori dari daftar tetap, koordinat di Pulau Jawa, sumber URL Wikipedia/Wikidata/OpenStreetMap, keterangan bersumber tanpa angka jarak dan hanya untuk titik yang memang terpilih). Jumlah per wilayah dan kategori: `cd backend && npx tsx scripts/cek-data.ts --landmark`.

- **Per wilayah** (`wilayahDariKota`): Jakarta 12, Surabaya 12, Yogyakarta 12 (termasuk Kabupaten Sleman), Bandung 11 (termasuk Kabupaten Bandung), Semarang 11, Solo 9 (termasuk Kabupaten Sukoharjo), Malang 7, Banyuwangi 3, Batu 3, dan masing-masing 1 di Banyumas, Cirebon, Depok, Jember, Kediri, Madiun, Magelang, Probolinggo, Sumedang.
- **Per kategori:** Wisata 28, Kampus 17, Museum 9, Pusat kota 8, Alun-alun 7, Mal 7, Rumah sakit 7, Taman 5, Pelabuhan 1.

Koordinat, menurut urutan prioritas (dicari lewat API, berurutan dengan jeda ≥ 1 detik dan User-Agent jelas):
1. **Artikel id.wikipedia** (koordinat halaman lewat API Wikipedia): 13 landmark lama + 26 landmark baru.
2. **Wikidata** (properti P625) kalau artikel id.wikipedia tidak memuat koordinat: 17 + 14. Universitas Airlangga punya beberapa kampus; titik Wikidata-nya berada di kawasan Kampus C (Mulyorejo).
3. **OpenStreetMap** (titik tengah objek hasil Nominatim) kalau artikel tidak ada atau tanpa koordinat: 3 + 16 (Pakuwon Mall, RSUD Dr. Soetomo, Masjid Nasional Al-Akbar, Gelora Bung Karno, Museum Geologi, Paris Van Java, Alun-Alun Utara dan Selatan Yogyakarta, Tugu Yogyakarta, Klenteng Sam Poo Kong, Taman Indonesia Kaya, Alun-Alun Utara Surakarta, Jawa Timur Park 1, RSUD Dr. Saiful Anwar, Kampung Warna-Warni Jodipan, Tugu Malang). Entri ini punya `catatan`.

Riset 9 Des 2026 (KEPUTUSAN #14):
- Setiap koordinat baru dicek jaraknya ke stasiun utama kotanya (0,3–17 km; yang terjauh Jawa Timur Park 1 dan Museum Angkut di Kota Batu).
- Bundaran Hotel Indonesia memakai koordinat artikel Monumen Selamat Datang (monumen di tengah bundaran).
- Alun-Alun Selatan Yogyakarta tidak punya artikel id.wikipedia; koordinatnya dari OpenStreetMap (way 550611994) pada percobaan kedua, setelah permintaan pertama kena batas laju (HTTP 429).
- Tidak dimasukkan: Pasar Klewer (pasar, di luar daftar kategori), Jembatan Suramadu (jembatan, bukan tempat tujuan turun), dan Universitas Muhammadiyah Malang (koordinat Wikidata menunjuk Kampus I di Jalan Bandung, bukan kampus utama di Tlogomas, jadi berisiko menyesatkan).
- Empat alun-alun lama (Bandung, Malang, Batu, Madiun) diubah kategorinya menjadi "Alun-alun"; perubahannya tercatat di `catatan` masing-masing.

Titik turun rekomendasi dihitung seed (SPEC §6): maksimal 3 stasiun + 3 terminal/agen/pool terdekat (jarak garis lurus) dalam radius 25 km, yang dilayani minimal satu layanan aktif dengan `bisaTurun`, tanpa titik berkoordinat `[PUSAT AREA]`. Urutannya: titik ≤ 1 km garis lurus lebih dulu (menurut garis lurus), sisanya menurut jarak rute dari `rute-landmark.json` kalau ada (KEPUTUSAN #12, #14). Pratinjau: `cd backend && npx tsx scripts/cek-data.ts --landmark`. Keterbatasan yang perlu diketahui:
- Gunung Bromo tidak punya titik dalam radius 25 km, sehingga saran turun mengembalikan daftar kosong dengan pesan.
- Universitas Indonesia (Depok) hanya mendapat stasiun antar kota terdekat di data (Jatinegara, ±17 km); stasiun KRL di dekat kampus tidak termasuk data.
- Pool DAMRI Banyuwangi dan Agen Nusantara Sukun memakai koordinat `[PERKIRAAN]` (lihat "Koordinat titik"), jadi jaraknya ke Pelabuhan Ketapang dan Undip ikut perkiraan.

`keterangan` per titik hanya diisi kalau ada sumbernya (2 entri): Stasiun Gambir untuk Monumen Nasional dan Stasiun Yogyakarta untuk Jalan Malioboro, keduanya dari artikel id.wikipedia stasiun tersebut.

## Geometri rute

`geometri-rute.json` dibuat sekali oleh `cd backend && npx tsx scripts/geometri-rute.ts` (8 Des 2026), lalu dibaca seed untuk kolom `RuteTitik.geometriKeBerikutnya` (SPEC §4.9). Aplikasi tidak memanggil layanan routing. Diperiksa oleh `cek-data`: setiap pasangan titik berurutan di data rute punya tepat satu entri, ujung polyline paling jauh 1,5 km dari koordinat titiknya, entri berhasil punya sumber URL, dan entri gagal punya alasan.

- Satu entri per pasangan titik tanpa memandang arah. Arah kebalikan layanan memakai polyline yang dibalik.
- **Kereta (137/137 berhasil):** jaringan `railway=rail` Pulau Jawa diunduh sekali dari Overpass API (overpass-api.de, data OSM per 7 Des 2026 23.18 UTC; graf 59.448 node, 16 komponen). Setiap stasiun di-snap ke node rel terdekat dalam 1 km pada komponen graf yang sama, lalu dihitung jalur terpendeknya. Panjang jalur 0,98–1,63× jarak garis lurus; yang tertinggi di lintas pegunungan (Purwakarta–Cimahi 1,63×, Cipeundeuy–Cibatu 1,57×).
- **Bus (124/126 berhasil):** server demo OSRM (profil `driving`), 124 permintaan berurutan dengan jeda minimal 1,1 detik. OSRM memilih rute mobil tercepat, jadi bisa berbeda dari jalur bus sebenarnya (mis. tol atau non-tol).
- **Gagal (2):** Terminal Tanjung Priok → Sumber Arta dan Sumber Arta → Terminal Pulo Gebang, karena Sumber Arta belum punya koordinat (lihat "Koordinat titik"). Layanan routing tidak dipanggil untuk keduanya; peta menyambung titik berkoordinat di sekitarnya dengan garis lurus putus-putus.
- **Dicurigai (5, panjang jalur > 2× garis lurus, tetap dipakai dan belum diperiksa manual):** Kebon Jeruk → Slipi (3,0×), Agen Aryo Jaya Medaeng → RedBus Lounge Medaeng (2,8×), Cibiru → Cileunyi (2,5×), Salatiga → Tingkir (2,3×), Purworejo → Wates (2,0×). Semuanya segmen bus yang menyentuh titik berkoordinat `[PUSAT AREA]` atau `[PERKIRAAN]`, jadi OSRM mengarah ke pusat area itu, bukan ke jalur yang dilewati bus. Tidak ada segmen kereta yang dicurigai.
- Polyline disederhanakan ±20 m (Douglas–Peucker). `panjangKm` dihitung sebelum disederhanakan.
- Data © OpenStreetMap contributors, lisensi ODbL (https://www.openstreetmap.org/copyright). Ini hasil routing, bukan jalur resmi operator.
- Menjalankan ulang script memakai cache di `backend/.cache/geometri/` (tidak di-commit), jadi Overpass dan OSRM tidak dipanggil ulang untuk segmen yang sudah ada.

## Rute landmark

`rute-landmark.json` dibuat sekali oleh `cd backend && npx tsx scripts/rute-landmark.ts` (9 Des 2026), lalu dibaca seed untuk kolom rute `LandmarkTitik` (`geometriJalan`, `jarakJalanKm`, `durasiMenit`, `sumberRute`, `modaRute`) dan untuk urutan peringkat (SPEC §6, KEPUTUSAN #12). Aplikasi dan seed tidak memanggil OSRM. Diperiksa oleh `cek-data`: setiap pasangan landmark–titik terpilih punya tepat satu entri, tidak ada entri untuk pasangan yang tidak terpilih, entri berhasil punya jarak, durasi, polyline, dan sumber URL OSRM, dan entri gagal punya alasan.

- **Pasangan (407):** 89 landmark × titik rekomendasinya, dipilih dengan fungsi yang sama dengan seed (`pilihRekomendasi`, garis lurus ≤ 25 km, 3 stasiun + 3 terminal/agen/pool). Gunung Bromo tidak punya pasangan.
- **Cara:** server demo OSRM (profil `driving`), dari titik ke landmark, 403 permintaan berurutan dengan jeda minimal 1,1 detik (4 sisanya dari cache geometri rute). Polyline disederhanakan ±20 m; `jarakJalanKm` (1 desimal) dan `durasiMenit` (bulat) dari jawaban OSRM sebelum disederhanakan.
- **Hasil:** 407 berhasil, 0 gagal. Jarak jalan 0,2–44 km (median 9,7 km); durasi 1–40 menit (median 11 menit). Durasi OSRM adalah waktu mobil tanpa macet, jadi aplikasi menampilkannya sebagai "perkiraan".
- **Dicurigai (50, jarak jalan > 2× garis lurus, tetap dipakai):** 24 di antaranya berjarak garis lurus < 2 km di pusat kota, tempat jalan satu arah, rel, atau sungai memaksa mobil memutar (mis. Jalan Malioboro ← Stasiun Yogyakarta 3,1 km vs 0,5 km, 6,2×; Monumen Kapal Selam ← Surabaya Gubeng 1,8 km vs 0,3 km, 6,0×). Yang jaraknya lebih jauh terjadi karena tidak ada jalan langsung (Taman Mini Indonesia Indah ← Terminal Kampung Rambutan 4,7×, Universitas Negeri Semarang ← Agen Nusantara Sukun 4,0× dengan koordinat agen `[PERKIRAAN]`, dan Kawah Ijen dari Banyuwangi 2,1–2,4× lewat jalan pegunungan). Daftar lengkap dicetak script di akhir proses.
- **Lebih pendek dari garis lurus (2):** Monumen Nasional ← Gambir (0,2 km vs 0,4 km) dan Tugu Malang ← Malang (0,4 km vs 0,5 km). OSRM menempelkan koordinat landmark ke jalan terdekat, jadi untuk jarak sependek ini rute jalannya bisa lebih pendek dari garis lurus antar koordinat.
- **Rute jalan kaki (KEPUTUSAN #14, 9 Des 2026):** untuk 40 pasangan dengan garis lurus ≤ 1,5 km, script juga meminta rute dari OSRM FOSSGIS profil foot (`routing.openstreetmap.de/routed-foot`), 40 permintaan berurutan dengan jeda minimal 1,1 detik, cache `backend/.cache/geometri/osrm-foot/`. Hasilnya di field `jalanKaki` setiap entri (null untuk pasangan > 1,5 km): 40 berhasil, 0 gagal. Seed memakai rute ini (`modaRute = JALAN_KAKI`) menggantikan rute berkendara; contoh Jalan Malioboro ← Stasiun Yogyakarta 0,7 km / ±10 menit jalan kaki (berkendara 3,1 km). Durasi OSRM jalan kaki ±5 km/jam, perkiraan.
- **Jalan kaki dicurigai (4, > 2× garis lurus, tetap dipakai):** Kampung Warna-Warni Jodipan ← Malang 2,6 km vs 0,6 km (4,3×; profil foot tampaknya tidak menemukan penyeberangan rel/sungai terdekat, padahal berkendara hanya 0,7 km), Pelabuhan Ketapang ← Pool DAMRI Banyuwangi 0,7 vs 0,2 km (3,5×), Monumen Kapal Selam ← Surabaya Gubeng 0,8 vs 0,3 km (2,7×), dan Monumen Nasional ← Gambir 0,9 vs 0,4 km (2,3×). Untuk jarak sependek ini selisihnya wajar (penempelan koordinat ke jalur pejalan kaki), kecuali Jodipan.
- Data © OpenStreetMap contributors, lisensi ODbL. Rute berkendara adalah hasil routing mobil; rute jalan kaki hanya untuk pasangan ≤ 1,5 km. Keduanya bukan rute angkutan umum.
- Menjalankan ulang script memakai cache `backend/.cache/geometri/osrm/` dan `osrm-foot/` (tidak di-commit). Kalau landmark atau titik berubah, jalankan ulang script lalu `cek-data`; pasangan terpilih yang tidak punya entri tetap memakai garis lurus dan dicetak sebagai peringatan seed.
