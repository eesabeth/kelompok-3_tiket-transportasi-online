/**
 * Denah kursi (SPEC §3.1, KEPUTUSAN #13). SATU konstanta per jenis transportasi; denah tidak disimpan per perjalanan.
 * - KERETA: 3 gerbong × 30 baris × 4 kursi (A B | lorong | C D), kode "<gerbong>-<baris><huruf>", mis. "2-15C".
 * - BUS: 7 baris × 4 kursi ("1A".."7D") + baris belakang "8A", "8B" (sisi kiri); kursi supir hanya digambar (depan kanan).
 */
import type { JenisTransportasi } from "../generated/prisma/enums.js";

export const DENAH = {
  KERETA: { gerbong: 3, baris: 30, kolom: ["A", "B", "C", "D"] },
  BUS: { baris: 7, kolom: ["A", "B", "C", "D"], barisBelakang: ["A", "B"], supir: true },
} as const;

/** Kolom di sebelah kiri lorong (A, B); lorong di antara kolom ke-2 dan ke-3. */
const LORONG_SETELAH_KOLOM = 2;

export type StatusKursi = "TERSEDIA" | "TERISI";
export type KursiDenah = { kode: string; label: string; status: StatusKursi };
export type BarisDenah = { nomor: number; kursi: (KursiDenah | null)[] };
export type BagianDenah = { nomor: number | null; nama: string; baris: BarisDenah[] };
export type Denah = { kolom: string[]; lorongSetelahKolom: number; supir: boolean; bagian: BagianDenah[] };

type BarisKerangka = { nomor: number; huruf: (string | null)[] };
type BagianKerangka = { nomor: number | null; nama: string; baris: BarisKerangka[] };

/** Bentuk denah tanpa status; satu-satunya tempat posisi kursi diturunkan dari DENAH. */
function kerangka(jenis: JenisTransportasi): BagianKerangka[] {
  if (jenis === "KERETA") {
    const k = DENAH.KERETA;
    return Array.from({ length: k.gerbong }, (_, g) => ({
      nomor: g + 1,
      nama: `Gerbong ${g + 1}`,
      baris: Array.from({ length: k.baris }, (_, b) => ({ nomor: b + 1, huruf: [...k.kolom] })),
    }));
  }
  const b = DENAH.BUS;
  const belakang = b.kolom.map((h) => ((b.barisBelakang as readonly string[]).includes(h) ? h : null));
  return [
    {
      nomor: null,
      nama: "Kabin",
      baris: [
        ...Array.from({ length: b.baris }, (_, i) => ({ nomor: i + 1, huruf: [...b.kolom] as (string | null)[] })),
        { nomor: b.baris + 1, huruf: belakang },
      ],
    },
  ];
}

const kodeKursi = (gerbong: number | null, baris: number, huruf: string) => `${gerbong === null ? "" : `${gerbong}-`}${baris}${huruf}`;

/** Semua kode kursi jenis itu, urut bagian → baris → kolom. */
export function daftarKodeKursi(jenis: JenisTransportasi): string[] {
  return kerangka(jenis).flatMap((g) => g.baris.flatMap((r) => r.huruf.flatMap((h) => (h === null ? [] : [kodeKursi(g.nomor, r.nomor, h)]))));
}

const KODE_PER_JENIS: Record<JenisTransportasi, ReadonlySet<string>> = {
  KERETA: new Set(daftarKodeKursi("KERETA")),
  BUS: new Set(daftarKodeKursi("BUS")),
};

/** Kapasitas = jumlah kursi di denah (KERETA 360, BUS 30). `Perjalanan.kapasitas` selalu bernilai ini. */
export const KAPASITAS_DENAH: Record<JenisTransportasi, number> = {
  KERETA: KODE_PER_JENIS.KERETA.size,
  BUS: KODE_PER_JENIS.BUS.size,
};

/** Kode harus persis sama dengan salah satu kode di denah (huruf besar, tanpa nol di depan). */
export function kursiAdaDiDenah(jenis: JenisTransportasi, kode: string): boolean {
  return KODE_PER_JENIS[jenis].has(kode);
}

/** Denah lengkap dengan status setiap kursi untuk himpunan kursi yang terpakai di segmen yang diminta. */
export function susunDenah(jenis: JenisTransportasi, terpakai: ReadonlySet<string>): Denah {
  return {
    kolom: [...DENAH[jenis].kolom],
    lorongSetelahKolom: LORONG_SETELAH_KOLOM,
    supir: jenis === "BUS" && DENAH.BUS.supir,
    bagian: kerangka(jenis).map((g) => ({
      nomor: g.nomor,
      nama: g.nama,
      baris: g.baris.map((r) => ({
        nomor: r.nomor,
        kursi: r.huruf.map((h) => {
          if (h === null) return null;
          const kode = kodeKursi(g.nomor, r.nomor, h);
          return { kode, label: `${r.nomor}${h}`, status: terpakai.has(kode) ? "TERISI" : "TERSEDIA" };
        }),
      })),
    })),
  };
}

/** Label ramah untuk pesan: "2-15C" → "Gerbong 2 kursi 15C" (kereta), "8A" → "Kursi 8A" (bus). */
export function labelKursi(kode: string): string {
  const m = /^(\d+)-(.+)$/.exec(kode);
  return m ? `Gerbong ${m[1]} kursi ${m[2]}` : `Kursi ${kode}`;
}

/** "Gerbong 2 kursi 15C dan gerbong 3 kursi 1A"; tiga atau lebih: "Kursi 8A, kursi 8B, dan kursi 9C". */
export function daftarLabelKursi(kode: readonly string[]): string {
  const label = kode.map((k, i) => (i === 0 ? labelKursi(k) : labelKursi(k).replace(/^./, (c) => c.toLowerCase())));
  if (label.length <= 2) return label.join(" dan ");
  return `${label.slice(0, -1).join(", ")}, dan ${label.at(-1)}`;
}
