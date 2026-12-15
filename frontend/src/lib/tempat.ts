/** Cari tempat tujuan dua langkah (KEPUTUSAN #14, SPEC §6): fungsi murni untuk daftar pilihan, URL, dan format jarak. */
import { formatKm } from "./format";
import type { JenisTransportasi, LandmarkCari, ModaRute } from "./tipe";

export const MIN_HURUF_TEMPAT = 2;
/** Jeda ketik sebelum memanggil /landmark/cari dan /lokasi/cari (≥ 300 ms, KEPUTUSAN #14). */
export const JEDA_KETIK_MS = 300;
export const NAMA_TEMPAT_DEFAULT = "Tempat pilihan";

/** Tempat yang dipilih dari daftar: landmark lokal, atau koordinat tempat dari Photon. */
export type PilihanTempat = { jenis: "landmark"; id: number } | { jenis: "lokasi"; lat: number; lng: number; nama: string };

const KUNCI_PILIHAN = ["landmark", "lat", "lng", "nama"] as const;

const angka = (s: string | null): number | null => {
  if (s === null || s.trim() === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/** Pilihan dari URL Beranda (`?landmark=` atau `?lat=&lng=&nama=`); tidak ada atau tidak valid → null (kembali ke daftar). */
export function bacaPilihanTempat(p: URLSearchParams): PilihanTempat | null {
  const id = p.get("landmark");
  if (id !== null) {
    const n = Number(id);
    return /^\d+$/.test(id) && Number.isSafeInteger(n) && n > 0 ? { jenis: "landmark", id: n } : null;
  }
  const lat = angka(p.get("lat"));
  const lng = angka(p.get("lng"));
  if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { jenis: "lokasi", lat, lng, nama: p.get("nama")?.trim().slice(0, 150) || NAMA_TEMPAT_DEFAULT };
}

/** Param baru dari `p`: kunci lain tetap; `tempat` = teks ketikan (kosong → dihapus); pilihan lama diganti atau dihapus. */
export function tulisPilihanTempat(p: URLSearchParams, teks: string, pilihan: PilihanTempat | null): URLSearchParams {
  const baru = new URLSearchParams(p);
  baru.delete("tempat");
  for (const k of KUNCI_PILIHAN) baru.delete(k);
  const t = teks.trim();
  if (t) baru.set("tempat", t);
  if (pilihan?.jenis === "landmark") baru.set("landmark", String(pilihan.id));
  else if (pilihan) {
    baru.set("lat", String(pilihan.lat));
    baru.set("lng", String(pilihan.lng));
    baru.set("nama", pilihan.nama);
  }
  return baru;
}

export function pathSaranTurun(p: PilihanTempat): string {
  const q =
    p.jenis === "landmark" ? new URLSearchParams({ landmarkId: String(p.id) }) : new URLSearchParams({ lat: String(p.lat), lng: String(p.lng), nama: p.nama });
  return `/saran-turun?${q}`;
}

/** Autocomplete form pencarian: titik dekat landmark, untuk naik (kolom Asal) atau turun (kolom Tujuan). */
export const pathSaranTitikLandmark = (kolom: "asal" | "tujuan", id: number) =>
  kolom === "asal" ? `/saran-naik?${new URLSearchParams({ landmarkId: String(id) })}` : pathSaranTurun({ jenis: "landmark", id });

export const daerahLandmark = (l: { wilayah: string | null; kota: string }) => l.wilayah ?? l.kota;

/** "Taman · Surabaya" */
export const labelLandmark = (l: LandmarkCari) => `${l.kategori} · ${daerahLandmark(l)}`;

export type GrupLandmark = { judul: string; isi: LandmarkCari[] };

/** Kelompokkan per wilayah (kota kalau wilayah kosong). Urutan grup = kemunculan pertama, jadi relevansi dari backend tetap. */
export function kelompokkanLandmark(daftar: LandmarkCari[]): GrupLandmark[] {
  const grup = new Map<string, LandmarkCari[]>();
  for (const l of daftar) {
    const k = daerahLandmark(l);
    const isi = grup.get(k);
    if (isi) isi.push(l);
    else grup.set(k, [l]);
  }
  return [...grup].map(([judul, isi]) => ({ judul, isi }));
}

/**
 * Jarak di kartu titik turun (SPEC §6): rute jalan → "±4,2 km · ±12 menit" + "berkendara (perkiraan)" atau
 * "jalan kaki (perkiraan)" sesuai `modaRute` (KEPUTUSAN #14); tanpa rute → "4,2 km" + "· jarak garis lurus"; tanpa jarak → null.
 */
export function formatJarakSaran(t: {
  jarakJalanKm: number | null;
  durasiMenit: number | null;
  jarakGarisLurusKm: number | null;
  modaRute?: ModaRute | null;
}): {
  utama: string;
  tambahan: string;
} | null {
  if (t.jarakJalanKm !== null) {
    const durasi = t.durasiMenit === null ? "" : ` · ±${Math.max(1, Math.round(t.durasiMenit))} menit`;
    return { utama: `±${formatKm(t.jarakJalanKm)}${durasi}`, tambahan: t.modaRute === "JALAN_KAKI" ? "jalan kaki (perkiraan)" : "berkendara (perkiraan)" };
  }
  if (t.jarakGarisLurusKm !== null) return { utama: formatKm(t.jarakGarisLurusKm), tambahan: "· jarak garis lurus" };
  return null;
}

/** Garis lurus ≤ 1 km (dibulatkan 0,1 km, seperti yang tampil) = dalam jarak jalan kaki; sama dengan backend (KEPUTUSAN #14). */
const dalamJarakJalanKaki = (km: number | null) => km !== null && Math.round(km * 10) / 10 <= 1;

/** Kalimat aturan urutan di atas daftar titik (SPEC §6): mengikuti data yang benar-benar tampil. */
export function keteranganUrutanSaran(titik: readonly { jarakGarisLurusKm: number | null; jarakJalanKm: number | null }[]): string {
  const rute = titik.filter((t) => t.jarakJalanKm !== null).length;
  if (rute === 0) return "diurutkan menurut jarak garis lurus";
  const dasar = rute === titik.length ? "jarak rute" : "jarak rute (garis lurus kalau rutenya belum ada)";
  return titik.some((t) => dalamJarakJalanKaki(t.jarakGarisLurusKm)) ? `yang ≤ 1 km garis lurus didahulukan, sisanya menurut ${dasar}` : `diurutkan menurut ${dasar}`;
}

type KolomTitikTempat = "asal" | "tujuan";
const JENIS_TITIK_TEMPAT: Record<JenisTransportasi, string> = { KERETA: "stasiun", BUS: "terminal atau agen bus" };

/** Judul grup titik setelah tempat dipilih di autocomplete: Asal = titik untuk naik (bisaNaik), Tujuan = titik turun. */
export function judulGrupTitikTempat(kolom: KolomTitikTempat, jt: JenisTransportasi, namaTempat: string): string {
  return kolom === "asal" ? `Naik dari ${JENIS_TITIK_TEMPAT[jt]} dekat ${namaTempat}` : `Turun dekat ${namaTempat}`;
}

/** Pesan kalau tempat itu tidak punya titik yang cocok dengan jenis transportasi. */
export function pesanTanpaTitikTempat(kolom: KolomTitikTempat, jt: JenisTransportasi, namaTempat: string): string {
  return `Belum ada ${JENIS_TITIK_TEMPAT[jt]}${kolom === "asal" ? " untuk naik" : ""} yang disarankan dekat ${namaTempat}.`;
}
