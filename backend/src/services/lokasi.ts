/**
 * "Tempat lain" lewat Photon (KEPUTUSAN #14, SPEC §6): geocoder data OpenStreetMap yang dipanggil HANYA dari backend.
 * Dibatasi ke Pulau Jawa (bbox) dan Indonesia (countrycode), batas waktu pendek, User-Agent jelas, cache di memori. Gagal → { tersedia: false }.
 */
import { konfigurasi } from "../config/env.js";
import { prisma } from "../db.js";
import { normalisasiTeks } from "../domain/cariLandmark.js";
import { jarakKm } from "../lib/haversine.js";

export type HasilLokasi = { nama: string; kategori: string | null; daerah: string | null; lat: number; lng: number };
export type JawabanLokasi = { tersedia: boolean; data: HasilLokasi[] };

export const USER_AGENT_PHOTON = "Lintas/1.0 (proyek kuliah Pemrograman Web; pencarian tempat tujuan)";
/** Pulau Jawa: minLon,minLat,maxLon,maxLat (sama dengan bbox geometri rute). */
const BBOX_JAWA = "105,-8.9,114.7,-5.8";
const LIMIT_PHOTON = 10;
const MAKS_HASIL = 5;
const BATAS_WAKTU_MS = 3_000;
const UMUR_CACHE_MS = 24 * 60 * 60 * 1000;
const MAKS_CACHE = 500;
const RADIUS_DUPLIKAT_LANDMARK_KM = 0.3;
const RADIUS_DUPLIKAT_PHOTON_KM = 1;

const cache = new Map<string, { kapan: number; data: HasilLokasi[] }>();
/** Photon menolak bahasa yang tidak diimpor (400). Setelah ditolak sekali, `lang` tidak dikirim lagi selama server hidup. */
let kirimLang = true;

/** Untuk test. */
export function kosongkanCacheLokasi(): void {
  cache.clear();
  kirimLang = true;
}

const KATEGORI: Record<string, string> = {
  "leisure/park": "Taman",
  "leisure/garden": "Taman",
  "amenity/university": "Kampus",
  "amenity/college": "Kampus",
  "shop/mall": "Mal",
  "shop/department_store": "Mal",
  "tourism/museum": "Museum",
  "amenity/hospital": "Rumah sakit",
  "tourism/attraction": "Wisata",
  "tourism/theme_park": "Wisata",
  "tourism/zoo": "Wisata",
  "tourism/viewpoint": "Wisata",
  "railway/station": "Stasiun",
  "amenity/bus_station": "Terminal",
  "amenity/place_of_worship": "Tempat ibadah",
  "place/city": "Daerah",
  "place/town": "Daerah",
  "place/village": "Daerah",
  "place/suburb": "Daerah",
  "place/neighbourhood": "Daerah",
};

type FiturPhoton = {
  geometry?: { coordinates?: unknown } | null;
  properties?: { name?: unknown; osm_key?: unknown; osm_value?: unknown; city?: unknown; county?: unknown; state?: unknown; countrycode?: unknown };
};

const teks = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

function petakan(f: FiturPhoton): HasilLokasi | null {
  const p = f.properties ?? {};
  const nama = teks(p.name);
  const k = f.geometry?.coordinates;
  if (!nama || !Array.isArray(k) || typeof k[0] !== "number" || typeof k[1] !== "number") return null;
  const cc = teks(p.countrycode);
  if (cc && cc.toUpperCase() !== "ID") return null;
  const kota = teks(p.city) ?? teks(p.county);
  const daerah = [kota, teks(p.state)].filter((x): x is string => x !== null && x !== nama).join(", ");
  return { nama, kategori: KATEGORI[`${String(p.osm_key)}/${String(p.osm_value)}`] ?? null, daerah: daerah || null, lat: k[1], lng: k[0] };
}

async function panggilPhoton(q: string): Promise<FiturPhoton[]> {
  const kirim = (denganLang: boolean) => {
    const url = new URL(konfigurasi.photonUrl);
    url.searchParams.set("q", q);
    url.searchParams.set("limit", String(LIMIT_PHOTON));
    url.searchParams.set("bbox", BBOX_JAWA);
    url.searchParams.set("countrycode", "ID");
    if (denganLang) url.searchParams.set("lang", "id");
    return fetch(url, { headers: { "User-Agent": USER_AGENT_PHOTON, Accept: "application/json" }, signal: AbortSignal.timeout(BATAS_WAKTU_MS) });
  };
  let res = await kirim(kirimLang);
  if (res.status === 400 && kirimLang) {
    const isi = await res.text();
    if (!/language/i.test(isi)) throw new Error(`Photon HTTP 400: ${isi.slice(0, 200)}`);
    kirimLang = false;
    res = await kirim(false);
  }
  if (!res.ok) throw new Error(`Photon HTTP ${res.status}`);
  const json = (await res.json()) as { features?: unknown };
  if (!Array.isArray(json.features)) throw new Error("Jawaban Photon tanpa features");
  return json.features as FiturPhoton[];
}

/** Buang duplikat landmark lokal (nama/alias sama atau ≤ 300 m) dan duplikat Photon (nama sama dalam 1 km). */
async function buangDuplikat(hasil: HasilLokasi[]): Promise<HasilLokasi[]> {
  const landmark = await prisma.landmark.findMany({ select: { nama: true, alias: true, lat: true, lng: true } });
  const namaLokal = new Set(landmark.flatMap((l) => [l.nama, ...l.alias].map(normalisasiTeks)));
  const tersimpan: HasilLokasi[] = [];
  for (const h of hasil) {
    const n = normalisasiTeks(h.nama);
    if (namaLokal.has(n)) continue;
    if (landmark.some((l) => (jarakKm(l, h) ?? Infinity) <= RADIUS_DUPLIKAT_LANDMARK_KM)) continue;
    if (tersimpan.some((t) => normalisasiTeks(t.nama) === n && (jarakKm(t, h) ?? Infinity) <= RADIUS_DUPLIKAT_PHOTON_KM)) continue;
    tersimpan.push(h);
    if (tersimpan.length === MAKS_HASIL) break;
  }
  return tersimpan;
}

export async function cariLokasi(q: string, now = Date.now()): Promise<JawabanLokasi> {
  const kunci = normalisasiTeks(q);
  const ada = cache.get(kunci);
  if (ada && now - ada.kapan < UMUR_CACHE_MS) return { tersedia: true, data: ada.data };

  let fitur: FiturPhoton[];
  try {
    fitur = await panggilPhoton(q);
  } catch (e) {
    console.warn(`Photon gagal untuk "${q}": ${e instanceof Error ? e.message : String(e)}`);
    return { tersedia: false, data: [] };
  }
  const data = await buangDuplikat(fitur.map(petakan).filter((h): h is HasilLokasi => h !== null));
  if (cache.size >= MAKS_CACHE) cache.delete(cache.keys().next().value!);
  cache.set(kunci, { kapan: now, data });
  return { tersedia: true, data };
}
