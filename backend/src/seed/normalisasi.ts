/**
 * Normalisasi data riset → layanan per arah (SPEC §4.2, §4.4). Fungsi murni.
 */
import type { JenisTitik, JenisTransportasi } from "../generated/prisma/enums.js";
import type { BusRiset, KaRiset } from "./sumber.js";

export type TitikSeed = { jenis: JenisTitik; nama: string; kode: string | null; kota: string };
export type RuteSeed = { titik: TitikSeed; bisaNaik: boolean; bisaTurun: boolean };
export type Arah = "DATA" | "BALIK";
/** Contoh jadwal bus arah data (SPEC §4.2: string kosong → null). Kereta: null (jadwal dari jadwal-contoh.json). */
export type ContohJadwalSeed = { berangkat: string | null; tiba: string | null; harga: number | null };
export type LayananSeed = {
  /** Nama KA atau `nama_layanan` bus: penghubung ke jadwal-contoh dan durasi-relasi. */
  kunci: string;
  arah: Arah;
  jenis: JenisTransportasi;
  operator: string;
  nama: string;
  nomor: string | null;
  kelasTersedia: string[];
  statusData: string;
  sumber: string[];
  catatan: string | null;
  rute: RuteSeed[];
  contohJadwal: ContohJadwalSeed | null;
};

export const OPERATOR_KERETA = "KAI";
const JENIS_TITIK_BUS: readonly JenisTitik[] = ["TERMINAL", "AGEN", "POOL", "LAINNYA"];

export function kunciTitik(t: { jenis: string; nama: string; kota: string }): string {
  return `${t.jenis}|${t.nama}|${t.kota}`;
}

/** Kunci pasangan titik berurutan tanpa memandang arah (geometri rute, SPEC §4.9). */
export function kunciSegmen(a: { jenis: string; nama: string; kota: string }, b: { jenis: string; nama: string; kota: string }): string {
  return [kunciTitik(a), kunciTitik(b)].sort().join(" ~ ");
}

const kosongJadiNull = (s: string | null | undefined): string | null => (s && s.trim() !== "" ? s.trim() : null);

function urutkan<T extends { urutan: number }>(daftar: T[]): T[] {
  return [...daftar].sort((a, b) => a.urutan - b.urutan);
}

export function normalisasiKereta(ka: KaRiset): [LayananSeed, LayananSeed] {
  const rute: RuteSeed[] = urutkan(ka.pemberhentian).map((p) => ({
    titik: { jenis: "STASIUN", nama: p.stasiun, kode: kosongJadiNull(p.kode), kota: p.kota },
    bisaNaik: true,
    bisaTurun: true,
  }));
  const dasar = {
    kunci: ka.nama,
    jenis: "KERETA" as const,
    operator: OPERATOR_KERETA,
    nama: ka.nama,
    kelasTersedia: ka.kelas.split(",").map((k) => k.trim()).filter((k) => k !== ""),
    statusData: ka.status,
    sumber: ka.sumber,
    catatan: kosongJadiNull(ka.catatan),
    contohJadwal: null,
  };
  return [
    { ...dasar, arah: "DATA", nomor: kosongJadiNull(ka.nomor), rute },
    { ...dasar, arah: "BALIK", nomor: null, rute: [...rute].reverse() },
  ];
}

export function normalisasiBus(bus: BusRiset): [LayananSeed, LayananSeed] {
  const rute: RuteSeed[] = urutkan(bus.titik).map((t) => {
    if (!JENIS_TITIK_BUS.includes(t.jenis as JenisTitik)) {
      throw new Error(`Jenis titik bus tidak dikenal: ${t.jenis} (${bus.nama_layanan})`);
    }
    return {
      titik: { jenis: t.jenis as JenisTitik, nama: t.nama, kode: null, kota: t.kota },
      bisaNaik: t.naik,
      bisaTurun: t.turun,
    };
  });
  const catatanAsli = kosongJadiNull(bus.catatan);
  const dasar = {
    kunci: bus.nama_layanan,
    jenis: "BUS" as const,
    operator: bus.po,
    nama: `${bus.po} ${bus.kelas}`,
    nomor: null,
    kelasTersedia: [bus.kelas],
    statusData: bus.status,
    sumber: bus.sumber,
    catatan: `Nama layanan di data riset: ${bus.nama_layanan}.${catatanAsli ? ` ${catatanAsli}` : ""}`,
    contohJadwal: {
      berangkat: kosongJadiNull(bus.contoh_jadwal.berangkat),
      tiba: kosongJadiNull(bus.contoh_jadwal.tiba),
      harga: bus.contoh_jadwal.harga,
    },
  };
  return [
    { ...dasar, arah: "DATA", rute },
    {
      ...dasar,
      arah: "BALIK",
      // Arah kebalikan: urutan dibalik, titik naik menjadi titik turun dan sebaliknya (SPEC §4.4).
      rute: [...rute].reverse().map((r) => ({ titik: r.titik, bisaNaik: r.bisaTurun, bisaTurun: r.bisaNaik })),
    },
  ];
}

/** Titik unik per `kunciTitik`, dalam urutan pertama kali muncul. */
export function kumpulkanTitik(layanan: LayananSeed[]): TitikSeed[] {
  const hasil = new Map<string, TitikSeed>();
  for (const l of layanan) {
    for (const r of l.rute) {
      const k = kunciTitik(r.titik);
      if (!hasil.has(k)) hasil.set(k, r.titik);
    }
  }
  return [...hasil.values()];
}

/** Koordinat titik mewakili pusat area (catatan `[PUSAT AREA]` di koordinat-titik.json, SPEC §4.3). */
export function koordinatPusatArea(catatan: string | null): boolean {
  return catatan != null && catatan.includes("[PUSAT AREA]");
}
