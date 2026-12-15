/**
 * Filter pemesanan yang DIPAKAI BERSAMA oleh GET /pemesanan dan GET /dashboard (SPEC §5),
 * supaya rekap dashboard selalu cocok dengan seluruh baris daftar untuk filter yang sama.
 */
import { z } from "zod";
import { prisma } from "../db.js";
import type { Prisma } from "../generated/prisma/client.js";
import { StatusPemesanan, type JenisTransportasi } from "../generated/prisma/enums.js";
import { metaHalaman, opsionalKosong, skemaHalaman, skemaJenisTransportasi, skemaQOpsional } from "../lib/skema.js";
import { awalHariWIB, skemaTanggal, tambahHari } from "../lib/waktu.js";
import type { Pengguna } from "../types/express.js";

const bentukFilter = {
  q: skemaQOpsional,
  status: opsionalKosong(z.enum(StatusPemesanan, { error: "Status tidak dikenal" })),
  jenisTransportasi: opsionalKosong(skemaJenisTransportasi),
  tanggalDari: opsionalKosong(skemaTanggal),
  tanggalSampai: opsionalKosong(skemaTanggal),
};

/** tanggalDari > tanggalSampai → 400 errors.tanggalSampai. */
function cekRentang(f: { tanggalDari?: string | undefined; tanggalSampai?: string | undefined }, ctx: z.RefinementCtx): void {
  if (f.tanggalDari && f.tanggalSampai && f.tanggalDari > f.tanggalSampai) {
    ctx.addIssue({ code: "custom", path: ["tanggalSampai"], message: "Tanggal sampai harus sama dengan atau setelah tanggal dari", input: f.tanggalSampai });
  }
}

export const skemaFilterPemesanan = z.object(bentukFilter).superRefine(cekRentang);
export type ParamFilterPemesanan = z.infer<typeof skemaFilterPemesanan>;

export const skemaDaftarPemesanan = z
  .object({
    ...bentukFilter,
    sort: opsionalKosong(z.enum(["dibuat", "berangkat", "total"], { error: "Urutan harus dibuat, berangkat, atau total" })).transform((s) => s ?? "dibuat"),
    order: opsionalKosong(z.enum(["asc", "desc"], { error: "Arah urutan harus asc atau desc" })).transform((o) => o ?? "desc"),
    ...skemaHalaman,
  })
  .superRefine(cekRentang);
export type ParamDaftarPemesanan = z.infer<typeof skemaDaftarPemesanan>;

/** Satu-satunya pembangun `where` untuk daftar pemesanan dan dashboard. */
export function buildFilterPemesanan(f: ParamFilterPemesanan, pengguna: Pengguna): Prisma.PemesananWhereInput {
  const syarat: Prisma.PemesananWhereInput[] = [];
  if (pengguna.role !== "ADMIN") syarat.push({ userId: pengguna.id });
  if (f.q) {
    const cocok = { contains: f.q, mode: "insensitive" as const };
    syarat.push({ OR: [{ kode: cocok }, { penumpang: { some: { nama: cocok } } }, { perjalanan: { layanan: { nama: cocok } } }] });
  }
  if (f.status) syarat.push({ status: f.status });
  if (f.jenisTransportasi) syarat.push({ perjalanan: { layanan: { jenis: f.jenisTransportasi } } });
  // Tanggal = tanggal NAIK penumpang (WIB), inklusif per hari (SPEC §3.5).
  if (f.tanggalDari) syarat.push({ waktuNaik: { gte: awalHariWIB(f.tanggalDari) } });
  if (f.tanggalSampai) syarat.push({ waktuNaik: { lt: awalHariWIB(tambahHari(f.tanggalSampai, 1)) } });
  return { AND: syarat };
}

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

export const pilihRingkasan = {
  kode: true,
  status: true,
  waktuNaik: true,
  waktuTurun: true,
  jumlahPenumpang: true,
  totalHarga: true,
  createdAt: true,
  user: { select: { nama: true } },
  asalTitik: { select: { nama: true } },
  tujuanTitik: { select: { nama: true } },
  perjalanan: { select: { layanan: { select: { nama: true, jenis: true } } } },
} satisfies Prisma.PemesananSelect;

export function keRingkasan(p: Prisma.PemesananGetPayload<{ select: typeof pilihRingkasan }>): RingkasanPemesanan {
  return {
    kode: p.kode,
    status: p.status,
    layanan: { nama: p.perjalanan.layanan.nama, jenis: p.perjalanan.layanan.jenis },
    asal: { nama: p.asalTitik.nama },
    tujuan: { nama: p.tujuanTitik.nama },
    waktuNaik: p.waktuNaik.toISOString(),
    waktuTurun: p.waktuTurun.toISOString(),
    jumlahPenumpang: p.jumlahPenumpang,
    totalHarga: p.totalHarga,
    createdAt: p.createdAt.toISOString(),
    pemesan: { nama: p.user.nama },
  };
}

const KOLOM_URUT = { dibuat: "createdAt", berangkat: "waktuNaik", total: "totalHarga" } as const;

export async function daftarPemesanan(
  params: ParamDaftarPemesanan,
  pengguna: Pengguna,
): Promise<{ data: RingkasanPemesanan[]; meta: ReturnType<typeof metaHalaman> }> {
  const where = buildFilterPemesanan(params, pengguna);
  const [total, baris] = await Promise.all([
    prisma.pemesanan.count({ where }),
    prisma.pemesanan.findMany({
      where,
      orderBy: [{ [KOLOM_URUT[params.sort]]: params.order }, { id: params.order }],
      skip: (params.page - 1) * params.limit,
      take: params.limit,
      select: pilihRingkasan,
    }),
  ]);
  return { data: baris.map(keRingkasan), meta: metaHalaman(params.page, params.limit, total) };
}
