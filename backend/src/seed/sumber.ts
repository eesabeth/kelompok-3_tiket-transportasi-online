/**
 * Tipe dan pembaca file riset `data/*.json` (SPEC §4). Tidak menyentuh database.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export type KaRiset = {
  nama: string;
  nomor: string;
  kelas: string;
  relasi: { awal: string; akhir: string };
  pemberhentian: { urutan: number; stasiun: string; kode: string; kota: string }[];
  sumber: string[];
  diriset: string;
  status: string;
  catatan: string;
};

export type BusRiset = {
  po: string;
  nama_layanan: string;
  kelas: string;
  relasi: { awal: string; akhir: string };
  titik: { urutan: number; nama: string; jenis: string; kota: string; naik: boolean; turun: boolean }[];
  contoh_jadwal: { berangkat: string; tiba: string; harga: number | null; sumber: string };
  sumber: string[];
  diriset: string;
  status: string;
  catatan: string;
};

export type EntriJadwalContoh = {
  ka: string;
  nomor: string;
  dari: string;
  ke: string;
  berangkat: string;
  tiba: string;
  hariTiba: number;
  kelas: { nama: string; harga: number | null }[];
  catatan?: string;
};
export type JadwalContoh = { keterangan: string; kereta: EntriJadwalContoh[] };

export type DurasiRelasi = {
  kereta: { ka: string; durasiMenit: number; sumber: string | null; catatan: string | null }[];
  bus: { nama_layanan: string; durasiMenit: number; sumber: string | null; catatan: string | null }[];
};

export type KoordinatTitik = {
  jenis: string;
  nama: string;
  kota: string;
  lat: number | null;
  lng: number | null;
  sumber: string | null;
  catatan: string | null;
};

export type KeteranganLandmarkRiset = { jenis: string; nama: string; kota: string; teks: string; sumber: string };

/** Entri `data/landmark.json` (SPEC §6). Titik rekomendasi tidak ditulis di file: dihitung seed dari koordinat. */
export type LandmarkRiset = {
  nama: string;
  alias: string[];
  kota: string;
  kategori: string;
  lat: number | null;
  lng: number | null;
  sumber: string;
  /** Catatan perubahan atau keterbatasan data (tidak dipakai seed). */
  catatan?: string;
  keterangan?: KeteranganLandmarkRiset[];
};

/** Entri `data/rute-landmark.json` (KEPUTUSAN #12, SPEC §6): rute jalan dari titik turun ke landmark, hasil script rute-landmark. */
export type RuteLandmarkRiset = {
  /** nama landmark (unik di landmark.json) */
  landmark: string;
  titik: { jenis: string; nama: string; kota: string };
  /** encoded polyline (Google, presisi 5) dari titik ke landmark; null = gagal dihitung */
  polyline: string | null;
  jarakJalanKm: number | null;
  durasiMenit: number | null;
  garisLurusKm: number | null;
  sumber: string | null;
  catatan: string | null;
  /**
   * Rute jalan kaki (KEPUTUSAN #14), hanya untuk pasangan dengan garis lurus ≤ 1,5 km; null/tidak ada untuk yang lain.
   * Berhasil → seed memakainya (modaRute JALAN_KAKI) menggantikan rute berkendara di atas.
   */
  jalanKaki?: RuteJalanKakiRiset | null;
};
export type RuteJalanKakiRiset = {
  /** encoded polyline dari titik ke landmark; null = gagal dihitung (alasan di catatan) */
  polyline: string | null;
  jarakKm: number | null;
  durasiMenit: number | null;
  sumber: string | null;
  catatan: string | null;
};
export type RuteLandmark = { keterangan: string; dibuat: string; rute: RuteLandmarkRiset[] };

/** Entri `data/geometri-rute.json` (SPEC §4.9): geometri satu pasangan titik berurutan, dihasilkan script geometri-rute. */
export type SegmenGeometri = {
  jenisTransportasi: "KERETA" | "BUS";
  dari: { jenis: string; nama: string; kota: string };
  ke: { jenis: string; nama: string; kota: string };
  /** encoded polyline (Google, presisi 5) dari `dari` ke `ke`; null = gagal dihitung */
  polyline: string | null;
  panjangKm: number | null;
  garisLurusKm: number | null;
  metode: string;
  sumber: string | null;
  catatan: string | null;
};
export type GeometriRute = { keterangan: string; dibuat: string; segmen: SegmenGeometri[] };

export type DataRiset = {
  kereta: KaRiset[];
  bus: BusRiset[];
  jadwalContoh: JadwalContoh;
  durasiRelasi: DurasiRelasi;
  koordinat: KoordinatTitik[];
  landmark: LandmarkRiset[];
  geometri: GeometriRute;
  /** kosong kalau data/rute-landmark.json belum dibuat (seed memakai garis lurus dan mencetak peringatan) */
  ruteLandmark: RuteLandmarkRiset[];
};

function baca<T>(dirData: string, nama: string): T {
  return JSON.parse(readFileSync(resolve(dirData, nama), "utf8")) as T;
}

export function bacaDataRiset(dirData: string): DataRiset {
  return {
    kereta: baca<{ ka: KaRiset[] }>(dirData, "rute-kereta.json").ka,
    bus: baca<{ layanan: BusRiset[] }>(dirData, "rute-bus.json").layanan,
    jadwalContoh: baca<JadwalContoh>(dirData, "jadwal-contoh.json"),
    durasiRelasi: baca<DurasiRelasi>(dirData, "durasi-relasi.json"),
    koordinat: baca<{ titik: KoordinatTitik[] }>(dirData, "koordinat-titik.json").titik,
    landmark: baca<{ landmark: LandmarkRiset[] }>(dirData, "landmark.json").landmark,
    geometri: baca<GeometriRute>(dirData, "geometri-rute.json"),
    ruteLandmark: existsSync(resolve(dirData, "rute-landmark.json")) ? baca<RuteLandmark>(dirData, "rute-landmark.json").rute : [],
  };
}
