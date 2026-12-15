/** Nilai form pencarian ↔ query string `/cari?asal=&asalLabel=&tujuan=&tujuanLabel=&tanggal=&jenisTransportasi=&jumlah=` (PLAN E3). */
import type { JenisTransportasi } from "./tipe";

/** `kriteria` sesuai API: `titik:<id>` atau `wilayah:<nama>`. */
export type PilihanTitik = { kriteria: string; label: string };
export type JumlahPenumpang = 1 | 2 | 3 | 4;
export type NilaiCari = { jenisTransportasi: JenisTransportasi; asal: PilihanTitik; tujuan: PilihanTitik; tanggal: string; jumlah: JumlahPenumpang };

export const JUMLAH_PENUMPANG: JumlahPenumpang[] = [1, 2, 3, 4];

export function keQueryCari(n: NilaiCari): string {
  return new URLSearchParams({
    asal: n.asal.kriteria,
    asalLabel: n.asal.label,
    tujuan: n.tujuan.kriteria,
    tujuanLabel: n.tujuan.label,
    tanggal: n.tanggal,
    jenisTransportasi: n.jenisTransportasi,
    jumlah: String(n.jumlah),
  }).toString();
}

function bacaPilihan(kriteria: string | null, label: string | null): PilihanTitik | undefined {
  if (!kriteria) return undefined;
  if (/^titik:\d+$/.test(kriteria)) return label ? { kriteria, label } : undefined;
  const wilayah = /^wilayah:(.+)$/.exec(kriteria)?.[1]?.trim();
  return wilayah ? { kriteria, label: label || wilayah } : undefined;
}

function tanggalSah(t: string | null): t is string {
  if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const [y, m, d] = t.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d;
}

/** Membaca query string dengan toleran: field yang tidak sah dibuang. */
export function bacaQueryCari(p: URLSearchParams): Partial<NilaiCari> {
  const hasil: Partial<NilaiCari> = {};
  const jenis = p.get("jenisTransportasi");
  if (jenis === "KERETA" || jenis === "BUS") hasil.jenisTransportasi = jenis;
  const asal = bacaPilihan(p.get("asal"), p.get("asalLabel"));
  if (asal) hasil.asal = asal;
  const tujuan = bacaPilihan(p.get("tujuan"), p.get("tujuanLabel"));
  if (tujuan) hasil.tujuan = tujuan;
  const tanggal = p.get("tanggal");
  if (tanggalSah(tanggal)) hasil.tanggal = tanggal;
  const jumlah = Number(p.get("jumlah"));
  if (JUMLAH_PENUMPANG.includes(jumlah as JumlahPenumpang)) hasil.jumlah = jumlah as JumlahPenumpang;
  return hasil;
}

export type UrutanHasil = "berangkat" | "harga" | "durasi";
export type ArahUrutan = "asc" | "desc";
export type FilterHasil = { kelas?: string; sort: UrutanHasil; order: ArahUrutan };

const URUTAN: UrutanHasil[] = ["berangkat", "harga", "durasi"];

/** Filter halaman hasil dari query string; nilai tidak dikenal diganti default (berangkat, asc). */
export function bacaFilterHasil(p: URLSearchParams): FilterHasil {
  const sort = p.get("sort");
  const order = p.get("order");
  const kelas = p.get("kelas")?.trim();
  return {
    sort: URUTAN.includes(sort as UrutanHasil) ? (sort as UrutanHasil) : "berangkat",
    order: order === "desc" ? "desc" : "asc",
    ...(kelas ? { kelas } : {}),
  };
}

/** Path GET /perjalanan/cari (tanpa label dan jumlah, yang hanya dipakai UI). */
export function pathCariPerjalanan(n: NilaiCari, f: FilterHasil): string {
  const q = new URLSearchParams({
    asal: n.asal.kriteria,
    tujuan: n.tujuan.kriteria,
    tanggal: n.tanggal,
    jenisTransportasi: n.jenisTransportasi,
    sort: f.sort,
    order: f.order,
  });
  if (f.kelas) q.set("kelas", f.kelas);
  return `/perjalanan/cari?${q}`;
}
