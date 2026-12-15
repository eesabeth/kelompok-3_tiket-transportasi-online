/**
 * Pemilihan titik turun rekomendasi untuk landmark (SPEC §6): dihitung dari koordinat, tidak dipilih manual.
 * Dipakai oleh seed (database) dan oleh `scripts/cek-data.ts` (data riset).
 */
import type { Db } from "../db.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { JenisTitik } from "../generated/prisma/enums.js";
import { jarakKm, type Koordinat } from "../lib/haversine.js";

export const RADIUS_REKOMENDASI_KM = 25;
export const MAKS_PER_KELOMPOK = 3;

/** Syarat RuteTitik agar titiknya "dilayani turun": bisaTurun pada layanan aktif. Dipakai seed dan GET /saran-turun. */
export const RUTE_DILAYANI_TURUN = { bisaTurun: true, layanan: { aktif: true } } satisfies Prisma.RuteTitikWhereInput;
/** Syarat RuteTitik agar titiknya "dilayani naik" (saran titik naik di kolom Asal, GET /saran-naik). */
export const RUTE_DILAYANI_NAIK = { bisaNaik: true, layanan: { aktif: true } } satisfies Prisma.RuteTitikWhereInput;

export type KelompokTitik = "STASIUN" | "BUS";

/** STASIUN = kelompok kereta; TERMINAL/AGEN/POOL = satu kelompok bus; LAINNYA tidak pernah direkomendasikan. */
export function kelompokTitik(jenis: JenisTitik): KelompokTitik | null {
  if (jenis === "STASIUN") return "STASIUN";
  if (jenis === "TERMINAL" || jenis === "AGEN" || jenis === "POOL") return "BUS";
  return null;
}

export type KandidatRekomendasi = {
  nama: string;
  jenis: JenisTitik;
  lat: number | null;
  lng: number | null;
  koordinatPusatArea: boolean;
  /** Dilayani minimal satu layanan aktif dengan bisaTurun = true di titik ini. */
  dilayaniTurun: boolean;
};

export type Rekomendasi<K> = { titik: K; jarakKm: number; peringkat: number };

export function pilihRekomendasi<K extends KandidatRekomendasi>(landmark: Koordinat, kandidat: K[]): Rekomendasi<K>[] {
  const lolos: { titik: K; jarakKm: number; kelompok: KelompokTitik }[] = [];
  for (const t of kandidat) {
    const kelompok = kelompokTitik(t.jenis);
    if (!kelompok || t.koordinatPusatArea || !t.dilayaniTurun) continue;
    const d = jarakKm(landmark, t);
    if (d == null || d > RADIUS_REKOMENDASI_KM) continue;
    lolos.push({ titik: t, jarakKm: d, kelompok });
  }
  lolos.sort((a, b) => a.jarakKm - b.jarakKm || a.titik.nama.localeCompare(b.titik.nama, "id"));
  const terpakai: Record<KelompokTitik, number> = { STASIUN: 0, BUS: 0 };
  const hasil: Rekomendasi<K>[] = [];
  for (const x of lolos) {
    if (terpakai[x.kelompok] >= MAKS_PER_KELOMPOK) continue;
    terpakai[x.kelompok]++;
    hasil.push({ titik: x.titik, jarakKm: x.jarakKm, peringkat: hasil.length + 1 });
  }
  return hasil;
}

/** Titik dengan garis lurus ≤ batas ini (setelah dibulatkan 0,1 km, seperti yang tampil) dianggap dalam jarak jalan kaki (KEPUTUSAN #14). */
export const BATAS_JALAN_KAKI_KM = 1;
/** Pasangan landmark–titik dengan garis lurus ≤ batas ini dihitung rute jalan kakinya oleh scripts/rute-landmark.ts. */
export const BATAS_RUTE_JALAN_KAKI_KM = 1.5;

export const dalamJarakJalanKaki = (garisLurusKm: number) => Math.round(garisLurusKm * 10) / 10 <= BATAS_JALAN_KAKI_KM;

/**
 * Peringkat titik terpilih (KEPUTUSAN #12, #14):
 * 1. titik dalam jarak jalan kaki (garis lurus ≤ 1 km) lebih dulu, diurutkan menurut garis lurus;
 * 2. sisanya menurut jarak jalan kalau ada (berkendara atau jalan kaki), kalau tidak garis lurus;
 * kunci sama → nama. Pemilihan titiknya tetap `pilihRekomendasi` (garis lurus, ≤ 25 km, 3 + 3).
 */
export function urutkanPeringkat<T extends { nama: string; jarakGarisLurusKm: number; jarakJalanKm: number | null }>(
  daftar: readonly T[],
): (T & { peringkat: number })[] {
  const kunci = (x: T): [number, number] => (dalamJarakJalanKaki(x.jarakGarisLurusKm) ? [0, x.jarakGarisLurusKm] : [1, x.jarakJalanKm ?? x.jarakGarisLurusKm]);
  return [...daftar]
    .sort((a, b) => {
      const [ka, kb] = [kunci(a), kunci(b)];
      return ka[0] - kb[0] || ka[1] - kb[1] || a.nama.localeCompare(b.nama, "id");
    })
    .map((x, i) => ({ ...x, peringkat: i + 1 }));
}

/**
 * Kandidat titik rekomendasi dari database: STASIUN/TERMINAL/AGEN/POOL berkoordinat, dengan status "dilayani" saat ini
 * untuk arah yang diminta (layanan aktif + bisaTurun, atau bisaNaik untuk arah "naik"; disimpan di `dilayaniTurun`
 * supaya `pilihRekomendasi` sama untuk kedua arah). Dipakai seed (LandmarkTitik), GET /saran-turun?lat=&lng=, dan GET /saran-naik.
 */
export async function ambilKandidatRekomendasi(db: Db, arah: "naik" | "turun" = "turun") {
  const titik = await db.titik.findMany({
    where: { jenis: { in: ["STASIUN", "TERMINAL", "AGEN", "POOL"] }, lat: { not: null }, lng: { not: null } },
    select: {
      id: true,
      nama: true,
      jenis: true,
      kota: true,
      wilayah: true,
      lat: true,
      lng: true,
      koordinatPusatArea: true,
      ruteTitik: { where: arah === "naik" ? RUTE_DILAYANI_NAIK : RUTE_DILAYANI_TURUN, take: 1, select: { id: true } },
    },
  });
  return titik.map(({ ruteTitik, ...t }) => ({ ...t, dilayaniTurun: ruteTitik.length > 0 }));
}
