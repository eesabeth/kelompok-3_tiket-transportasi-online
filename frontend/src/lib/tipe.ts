/** Tipe respons API yang dipakai halaman (cermin service backend, Fase C, D, D2). Tanggal dari API bertipe string ISO. */

export type Role = "PENUMPANG" | "ADMIN";
export type JenisTransportasi = "KERETA" | "BUS";
export type JenisTitik = "STASIUN" | "TERMINAL" | "AGEN" | "POOL" | "LAINNYA";
export type SumberData = "ACCESS_SCREENSHOT" | "SUMBER_WEB" | "SIMULASI";
export type StatusPemesanan = "MENUNGGU_PEMBAYARAN" | "MENUNGGU_VERIFIKASI" | "DIKONFIRMASI" | "SELESAI" | "DITOLAK" | "DIBATALKAN" | "KEDALUWARSA";

export type JenisKelamin = "PEREMPUAN" | "LAKI_LAKI";
export type Pengguna = { id: number; nama: string; email: string; role: Role; jenisKelamin?: JenisKelamin };
export type HasilMasuk = { token: string; pengguna: Pengguna };

/** GET /opsi */
export type Opsi = {
  status: StatusPemesanan[];
  jenisTransportasi: JenisTransportasi[];
  jenisTitik: JenisTitik[];
  sumberData: SumberData[];
  wilayah: string[];
  kelas: Record<JenisTransportasi, string[]>;
};

/** GET /titik/cari */
export type HasilCariTitik = {
  wilayah: { nama: string; contohKota: string[] }[];
  titik: { id: number; nama: string; jenis: JenisTitik; kota: string; wilayah: string | null }[];
};

export type TitikSegmen = { titikId: number; nama: string; urutan: number; waktu: string; perkiraan: boolean };

/** Satu elemen GET /perjalanan/cari */
export type HasilCari = {
  perjalananId: number;
  layanan: { id: number; nama: string; jenis: JenisTransportasi; operator: string; asal: string; tujuan: string };
  kelas: string;
  asal: TitikSegmen;
  tujuan: TitikSegmen;
  durasiMenit: number;
  hargaPerOrang: number;
  sisaKursi: number;
  sudahBerangkat: boolean;
  sumberJadwal: SumberData;
};

export type TitikRuteDetail = {
  urutan: number;
  titikId: number;
  nama: string;
  jenis: JenisTitik;
  kota: string;
  wilayah: string | null;
  lat: number | null;
  lng: number | null;
  bisaNaik: boolean;
  bisaTurun: boolean;
  waktu: string;
  perkiraan: boolean;
  /** Encoded polyline (presisi 5) jalur ke titik berikutnya; null di titik terakhir dan segmen tanpa geometri. */
  geometriKeBerikutnya: string | null;
};

export type StatusKursi = "TERSEDIA" | "TERISI";
export type KursiDenah = { kode: string; label: string; status: StatusKursi };

/** GET /perjalanan/:id/kursi (SPEC §5, KEPUTUSAN #13): denah tetap per jenis transportasi + status kursi untuk satu segmen. */
export type DenahKursi = {
  kursiPerempuan?: string[];
  perjalananId: number;
  jenisTransportasi: JenisTransportasi;
  asalUrutan: number;
  tujuanUrutan: number;
  kapasitas: number;
  sisaKursi: number;
  denah: {
    kolom: string[];
    lorongSetelahKolom: number;
    supir: boolean;
    /** Kereta: Gerbong 1–3; bus: satu bagian "Kabin" (nomor null). `kursi` sejajar `kolom`, null = tidak ada kursi. */
    bagian: { nomor: number | null; nama: string; baris: { nomor: number; kursi: (KursiDenah | null)[] }[] }[];
  };
};

/** GET /perjalanan/:id */
export type DetailPerjalanan = {
  perjalanan: {
    id: number;
    kelas: string;
    waktuBerangkat: string;
    waktuTiba: string;
    durasiMenit: number;
    kapasitas: number;
    hargaPenuh: number;
    sumberJadwal: SumberData;
  };
  layanan: { id: number; nama: string; jenis: JenisTransportasi; operator: string; aktif: boolean };
  rute: TitikRuteDetail[];
  segmen: { asal: TitikSegmen; tujuan: TitikSegmen; durasiMenit: number };
  hargaPerOrang: number;
  sisaKursi: number;
  sudahBerangkat: boolean;
};

export type LogStatus = {
  dariStatus: StatusPemesanan | null;
  keStatus: StatusPemesanan;
  aksi: string;
  oleh: { id: number; nama: string; role: Role } | null;
  catatan: string | null;
  createdAt: string;
};

/** GET /pemesanan/:kode (dan respons aksi pemesanan) */
export type DetailPemesanan = {
  pemesanan: {
    id: number;
    kode: string;
    status: StatusPemesanan;
    jumlahPenumpang: number;
    hargaPerOrang: number;
    totalHarga: number;
    waktuNaik: string;
    waktuTurun: string;
    batasBayar: string;
    buktiDiunggahPada: string | null;
    alasanPenolakan: string | null;
    createdAt: string;
    updatedAt: string;
  };
  pemesan: { id: number; nama: string; email: string };
  layanan: { id: number; nama: string; jenis: JenisTransportasi; operator: string };
  perjalanan: { id: number; kelas: string; waktuBerangkat: string; durasiMenit: number; sumberJadwal: SumberData };
  asal: { titikId: number; nama: string; urutan: number };
  tujuan: { titikId: number; nama: string; urutan: number };
  /** `kodeKursi`: "2-15C" (kereta, gerbong-baris-kolom) atau "7C" (bus); tampilkan lewat `labelKursi`. */
  penumpang: { id: number; nama: string; nomorIdentitas: string; kodeKursi: string; kodeTiket: string | null }[];
  log: LogStatus[];
  ruteSegmen: {
    urutan: number;
    titikId: number;
    nama: string;
    jenis: JenisTitik;
    kota: string;
    lat: number | null;
    lng: number | null;
    waktu: string;
    perkiraan: boolean;
  }[];
  adaBukti: boolean;
};

/** Satu baris GET /pemesanan */
export type RingkasanPemesanan = {
  kode: string;
  status: StatusPemesanan;
  layanan: { nama: string; jenis: JenisTransportasi };
  asal: { nama: string };
  tujuan: { nama: string };
  waktuNaik: string;
  waktuTurun: string;
  jumlahPenumpang: number;
  totalHarga: number;
  createdAt: string;
  pemesan: { nama: string };
};

export type Halaman<T> = { data: T[]; meta: { page: number; limit: number; total: number; totalPages: number } };

/** GET /saran-turun?landmarkId= atau ?lat=&lng=&nama= (SPEC §5–§6). */
export type TitikSaran = {
  titikId: number;
  nama: string;
  jenis: JenisTitik;
  kota: string;
  wilayah: string | null;
  lat: number | null;
  lng: number | null;
  peringkat: number;
  keterangan: string | null;
  jarakGarisLurusKm: number | null;
  /** rute jalan titik → tempat (KEPUTUSAN #12); null untuk tempat dari Photon atau rute yang gagal dihitung */
  jarakJalanKm: number | null;
  durasiMenit: number | null;
  /** encoded polyline presisi 5, dari titik ke tempat */
  geometriJalan: string | null;
  /** moda rute di atas (KEPUTUSAN #14); null = tanpa rute */
  modaRute: ModaRute | null;
};

export type ModaRute = "BERKENDARA" | "JALAN_KAKI";

/** `id` null = tempat dari Photon (koordinat). */
export type TempatSaran = {
  id: number | null;
  nama: string;
  kategori: string | null;
  kota: string | null;
  wilayah: string | null;
  lat: number | null;
  lng: number | null;
};

export type SaranTurun = { tempat: TempatSaran; titik: TitikSaran[]; pesan: string | null };

/** GET /landmark/cari */
export type LandmarkCari = { id: number; nama: string; kategori: string; kota: string; wilayah: string | null };

/** GET /lokasi/cari ("Tempat lain" dari Photon; `tersedia` false = Photon gagal) */
export type LokasiCari = { nama: string; kategori: string | null; daerah: string | null; lat: number; lng: number };
export type JawabanLokasi = { tersedia: boolean; data: LokasiCari[] };

/** GET /dashboard */
export type Dashboard = {
  perStatus: Record<StatusPemesanan, number>;
  perJenis: Record<JenisTransportasi, number>;
  pendapatanTerkonfirmasi: number;
  antreanVerifikasi: { jumlah: number; tertua: RingkasanPemesanan[] };
  okupansiTertinggi: {
    perjalananId: number;
    layanan: { nama: string; jenis: JenisTransportasi };
    kelas: string;
    waktuBerangkat: string;
    kapasitas: number;
    terisi: number;
    persen: number;
  }[];
  diperbaruiPada: string;
};
