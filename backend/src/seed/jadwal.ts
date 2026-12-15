/**
 * Rencana keberangkatan harian per layanan: jam, durasi, kelas, harga, sumber jadwal (SPEC §4.5). Fungsi murni.
 */
import type { JenisTransportasi, SumberData } from "../generated/prisma/enums.js";
import type { Arah, LayananSeed } from "./normalisasi.js";
import type { DurasiRelasi, JadwalContoh } from "./sumber.js";

export const JAM_HASH = ["05:30", "08:00", "13:15", "17:45", "20:30"] as const;
const MAKS_KELAS = 2;

/** FNV-1a 32-bit atas byte UTF-8. */
function fnv1a(teks: string): number {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(teks)) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function jamHash(nama: string, arah: Arah, indeks: number): string {
  return JAM_HASH[fnv1a(`${nama}|${arah}|${indeks}`) % JAM_HASH.length]!;
}

function menitDariJam(jam: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(jam);
  if (!m) throw new Error(`Format jam tidak valid: "${jam}"`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Durasi dalam menit. Tanpa `hariTiba`: tiba lebih awal dari berangkat berarti tiba keesokan hari. */
export function durasiDariJam(berangkat: string, tiba: string, hariTiba?: number): number {
  const b = menitDariJam(berangkat);
  const t = menitDariJam(tiba);
  const hari = hariTiba ?? (t < b ? 1 : 0);
  return t + hari * 24 * 60 - b;
}

const HARGA_DEFAULT: Record<JenisTransportasi, Record<string, number>> = {
  KERETA: {
    Ekonomi: 200_000,
    "Ekonomi Premium": 300_000,
    Eksekutif: 450_000,
    Priority: 800_000,
    Luxury: 1_200_000,
    Panoramic: 1_300_000,
    "Compartment Suite": 1_800_000,
  },
  BUS: {
    Ekonomi: 80_000,
    "Ekonomi AC": 80_000,
    Patas: 120_000,
    "Patas AC": 120_000,
    "Bisnis AC": 130_000,
    Eksekutif: 250_000,
    Sleeper: 550_000,
  },
};

export function hargaDefault(jenis: JenisTransportasi, kelas: string): number {
  const harga = HARGA_DEFAULT[jenis][kelas];
  if (harga === undefined) throw new Error(`Harga default tidak dikenal untuk ${jenis} kelas "${kelas}"`);
  return harga;
}

export type Keberangkatan = {
  jam: string;
  durasiMenit: number;
  kelas: { nama: string; harga: number }[];
  sumberJadwal: SumberData;
};

type Konteks = { jadwalContoh: JadwalContoh; durasiRelasi: DurasiRelasi; peringatan: string[] };

/** Durasi dari durasi-relasi.json, atau fallback per segmen dengan peringatan. */
function durasiRelasi(layanan: LayananSeed, ctx: Konteks): number {
  const entri =
    layanan.jenis === "KERETA"
      ? ctx.durasiRelasi.kereta.find((d) => d.ka === layanan.kunci)
      : ctx.durasiRelasi.bus.find((d) => d.nama_layanan === layanan.kunci);
  if (entri) return entri.durasiMenit;
  const perSegmen = layanan.jenis === "KERETA" ? 40 : 50;
  const durasi = perSegmen * (layanan.rute.length - 1);
  ctx.peringatan.push(`Durasi relasi "${layanan.kunci}" tidak ada di durasi-relasi.json; dipakai ${perSegmen} menit × segmen = ${durasi} menit`);
  return durasi;
}

/** Arah kebalikan: jumlah keberangkatan sama, jam hash, durasi/kelas sama, SIMULASI. */
function balikDari(balik: LayananSeed, daftar: Keberangkatan[]): Keberangkatan[] {
  return daftar.map((k, i) => ({ ...k, jam: jamHash(balik.nama, "BALIK", i), sumberJadwal: "SIMULASI" }));
}

export function rencanaKeberangkatan(
  data: LayananSeed,
  balik: LayananSeed,
  ctx: Konteks,
): { data: Keberangkatan[]; balik: Keberangkatan[] } {
  const titikAwal = data.rute[0]!.titik.nama;
  const titikAkhir = data.rute.at(-1)!.titik.nama;

  if (data.jenis === "KERETA") {
    const entri = ctx.jadwalContoh.kereta.filter((e) => e.ka === data.kunci);
    if (entri.length > 0) {
      const hasil = entri.map((e): Keberangkatan => {
        if (e.dari !== titikAwal || e.ke !== titikAkhir) {
          throw new Error(`jadwal-contoh ${e.ka} ${e.nomor}: ${e.dari}→${e.ke} tidak sama dengan rute data ${titikAwal}→${titikAkhir}`);
        }
        return {
          jam: e.berangkat,
          durasiMenit: durasiDariJam(e.berangkat, e.tiba, e.hariTiba),
          kelas: e.kelas.slice(0, MAKS_KELAS).map((k) => ({ nama: k.nama, harga: k.harga ?? hargaDefault("KERETA", k.nama) })),
          sumberJadwal: "ACCESS_SCREENSHOT",
        };
      });
      return { data: hasil, balik: balikDari(balik, hasil) };
    }
    const durasi = durasiRelasi(data, ctx);
    const kelas = data.kelasTersedia.slice(0, MAKS_KELAS).map((k) => ({ nama: k, harga: hargaDefault("KERETA", k) }));
    const hasil: Keberangkatan[] = [{ jam: jamHash(data.nama, "DATA", 0), durasiMenit: durasi, kelas, sumberJadwal: "SIMULASI" }];
    return { data: hasil, balik: balikDari(balik, hasil) };
  }

  // Bus: jam/harga/tiba dari contoh_jadwal arah data.
  const contoh = data.contohJadwal;
  if (!contoh) throw new Error(`Layanan bus "${data.kunci}" tanpa contohJadwal`);
  const durasi = contoh.berangkat && contoh.tiba ? durasiDariJam(contoh.berangkat, contoh.tiba) : durasiRelasi(data, ctx);
  const kelas = data.kelasTersedia
    .slice(0, MAKS_KELAS)
    .map((k) => ({ nama: k, harga: contoh.harga ?? hargaDefault("BUS", k) }));
  const hasil: Keberangkatan[] = [
    contoh.berangkat
      ? { jam: contoh.berangkat, durasiMenit: durasi, kelas, sumberJadwal: "SUMBER_WEB" }
      : { jam: jamHash(data.nama, "DATA", 0), durasiMenit: durasi, kelas, sumberJadwal: "SIMULASI" },
  ];
  return { data: hasil, balik: balikDari(balik, hasil) };
}
