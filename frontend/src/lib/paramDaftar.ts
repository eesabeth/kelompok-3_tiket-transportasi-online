import type { JenisTransportasi, StatusPemesanan } from "./tipe";

/** State daftar pemesanan (penumpang F5, admin G1/G2). Sama persis dengan parameter GET /pemesanan dan GET /dashboard (SPEC §5). */
export type UrutanDaftar = "dibuat" | "berangkat" | "total";
export type ParamDaftar = {
  q?: string;
  status?: StatusPemesanan;
  jenisTransportasi?: JenisTransportasi;
  tanggalDari?: string;
  tanggalSampai?: string;
  sort?: UrutanDaftar;
  order?: "asc" | "desc";
  page?: number;
};

const STATUS: StatusPemesanan[] = ["MENUNGGU_PEMBAYARAN", "MENUNGGU_VERIFIKASI", "DIKONFIRMASI", "SELESAI", "DITOLAK", "DIBATALKAN", "KEDALUWARSA"];
const JENIS: JenisTransportasi[] = ["KERETA", "BUS"];
const URUTAN: UrutanDaftar[] = ["dibuat", "berangkat", "total"];
const ARAH = ["asc", "desc"] as const;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

const pilih = <T extends string>(nilai: string | null, daftar: readonly T[]): T | undefined =>
  (daftar as readonly string[]).includes(nilai ?? "") ? (nilai as T) : undefined;

export function bacaParam(sp: URLSearchParams): ParamDaftar {
  const p: ParamDaftar = {
    q: sp.get("q")?.trim() || undefined,
    status: pilih(sp.get("status"), STATUS),
    jenisTransportasi: pilih(sp.get("jenisTransportasi"), JENIS),
    tanggalDari: TANGGAL.test(sp.get("tanggalDari") ?? "") ? sp.get("tanggalDari")! : undefined,
    tanggalSampai: TANGGAL.test(sp.get("tanggalSampai") ?? "") ? sp.get("tanggalSampai")! : undefined,
    sort: pilih(sp.get("sort"), URUTAN),
    order: pilih(sp.get("order"), ARAH),
  };
  const page = Number(sp.get("page"));
  if (Number.isInteger(page) && page > 1) p.page = page;
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) as ParamDaftar;
}

const KUNCI = ["q", "status", "jenisTransportasi", "tanggalDari", "tanggalSampai", "sort", "order", "page"] as const;

/** Nilai kosong (dan page 1) tidak ditulis, supaya URL tetap pendek. */
export function tulisParam(p: ParamDaftar): URLSearchParams {
  const sp = new URLSearchParams();
  for (const k of KUNCI) {
    const v = p[k];
    if (v === undefined || v === "" || (k === "page" && Number(v) <= 1)) continue;
    sp.set(k, String(k === "q" ? String(v).trim() : v));
  }
  return sp;
}

/** Filter, cari, atau urutan berubah → kembali ke halaman 1; nilai kosong dibuang. */
export function gantiFilter(lama: ParamDaftar, perubahan: Partial<ParamDaftar>): ParamDaftar {
  return bacaParam(tulisParam({ ...lama, ...perubahan, page: undefined }));
}

export function keQueryApi(p: ParamDaftar, limit: number): string {
  const sp = tulisParam(p);
  sp.set("limit", String(limit));
  return sp.toString();
}

/** Ada cari/filter aktif (urutan dan halaman tidak dihitung). */
export const adaFilter = (p: ParamDaftar) => Boolean(p.q || p.status || p.jenisTransportasi || p.tanggalDari || p.tanggalSampai);
