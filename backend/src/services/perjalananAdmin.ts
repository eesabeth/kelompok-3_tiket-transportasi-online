/**
 * CRUD perjalanan (admin, SPEC §3.2, §3.3, §5). Ubah perjalanan: kunciPerjalanan → aturan §3.2 → update, dalam satu transaksi.
 * `kapasitas` selalu kapasitas denah jenis layanannya (KEPUTUSAN #13) dan tidak diterima dari body.
 */
import { z } from "zod";
import { prisma, type Tx } from "../db.js";
import { KAPASITAS_DENAH } from "../domain/denah.js";
import { kunciLayanan, kunciPerjalanan } from "../domain/kunci.js";
import type { Prisma } from "../generated/prisma/client.js";
import { SumberData, type JenisTransportasi } from "../generated/prisma/enums.js";
import { errorKonflik, errorTidakDitemukan, errorValidasi, kodeErrorPrisma } from "../lib/errors.js";
import { metaHalaman, opsionalKosong, skemaHalaman, skemaJenisTransportasi, skemaQOpsional } from "../lib/skema.js";
import { awalHariWIB, skemaTanggal, tambahHari, tambahMenit } from "../lib/waktu.js";

const OPSI_TRANSAKSI = { timeout: 10_000 };
const bulat = (label: string, min: number, maks: number) =>
  z
    .number({ error: `${label} harus angka` })
    .int({ error: `${label} harus bilangan bulat` })
    .min(min, { error: `${label} minimal ${min}` })
    .max(maks, { error: `${label} maksimal ${maks}` });

export const skemaPerjalanan = z.object({
  layananId: bulat("Layanan", 1, Number.MAX_SAFE_INTEGER),
  kelas: z.string({ error: "Kelas wajib diisi" }).trim().min(1, { error: "Kelas wajib diisi" }).max(50, { error: "Kelas maksimal 50 karakter" }),
  // Instan dengan zona eksplisit (Z atau +07:00); tanpa zona ditolak supaya tidak bergantung TZ server (SPEC §3.5).
  waktuBerangkat: z.iso.datetime({ offset: true, error: "Waktu berangkat harus ISO 8601 dengan zona waktu, mis. 2026-12-20T05:30:00+07:00" }).transform((s) => new Date(s)),
  durasiMenit: bulat("Durasi", 1, 4320),
  // Kapasitas mengikuti denah kursi jenis layanannya; dikirim dengan nilai apa pun → 400 errors.kapasitas (SPEC §3.2).
  kapasitas: z.never({ error: "Kapasitas mengikuti denah kursi (kereta 360, bus 30) dan tidak bisa diisi" }).optional(),
  hargaPenuh: bulat("Harga", 0, 100_000_000),
  sumberJadwal: z.enum(SumberData, { error: "Sumber jadwal tidak dikenal" }),
});
export type InputPerjalanan = z.infer<typeof skemaPerjalanan>;

export const skemaDaftarPerjalanan = z.object({
  q: skemaQOpsional,
  jenisTransportasi: opsionalKosong(skemaJenisTransportasi),
  tanggal: opsionalKosong(skemaTanggal),
  ...skemaHalaman,
});

const pilihPerjalanan = {
  id: true,
  layananId: true,
  kelas: true,
  waktuBerangkat: true,
  durasiMenit: true,
  kapasitas: true,
  hargaPenuh: true,
  sumberJadwal: true,
  layanan: { select: { id: true, nama: true, jenis: true } },
  _count: { select: { pemesanan: true } },
} satisfies Prisma.PerjalananSelect;

function kePerjalanan({ _count, ...p }: Prisma.PerjalananGetPayload<{ select: typeof pilihPerjalanan }>) {
  return {
    ...p,
    waktuBerangkat: p.waktuBerangkat.toISOString(),
    waktuTiba: tambahMenit(p.waktuBerangkat, p.durasiMenit).toISOString(),
    jumlahPemesanan: _count.pemesanan,
  };
}

/**
 * Layanan harus ada dan aktif; kelas harus ada di kelasTersedia (Keputusan implementasi #7). Mengembalikan jenis layanan.
 * Baris Layanan dikunci FOR SHARE dulu supaya PUT /layanan tidak menghapus kelas/menonaktifkan layanan di tengah pemeriksaan.
 */
async function periksaLayananKelas(tx: Tx, input: Pick<InputPerjalanan, "layananId" | "kelas">): Promise<JenisTransportasi> {
  await kunciLayanan(tx, input.layananId, "SHARE");
  const l = await tx.layanan.findUnique({ where: { id: input.layananId }, select: { aktif: true, kelasTersedia: true, jenis: true } });
  if (!l) throw errorValidasi({ layananId: "Layanan tidak ditemukan" });
  if (!l.aktif) throw errorValidasi({ layananId: "Layanan tidak aktif; perjalanan baru tidak bisa dibuat" });
  if (!l.kelasTersedia.includes(input.kelas)) throw errorValidasi({ kelas: `Kelas harus salah satu dari: ${l.kelasTersedia.join(", ")}` });
  return l.jenis;
}

/** Kolom yang ditulis ke Perjalanan: input tanpa `kapasitas` + kapasitas denah jenis layanannya. */
function dataPerjalanan({ kapasitas: _kapasitas, ...input }: InputPerjalanan, jenis: JenisTransportasi) {
  return { ...input, kapasitas: KAPASITAS_DENAH[jenis] };
}

export async function daftarPerjalanan(p: z.infer<typeof skemaDaftarPerjalanan>) {
  const where: Prisma.PerjalananWhereInput = {
    ...(p.q || p.jenisTransportasi
      ? { layanan: { ...(p.q ? { nama: { contains: p.q, mode: "insensitive" as const } } : {}), ...(p.jenisTransportasi ? { jenis: p.jenisTransportasi } : {}) } }
      : {}),
    // tanggal = tanggal WIB waktuBerangkat.
    ...(p.tanggal ? { waktuBerangkat: { gte: awalHariWIB(p.tanggal), lt: awalHariWIB(tambahHari(p.tanggal, 1)) } } : {}),
  };
  const [total, data] = await Promise.all([
    prisma.perjalanan.count({ where }),
    prisma.perjalanan.findMany({ where, orderBy: [{ waktuBerangkat: "asc" }, { id: "asc" }], skip: (p.page - 1) * p.limit, take: p.limit, select: pilihPerjalanan }),
  ]);
  return { data: data.map(kePerjalanan), meta: metaHalaman(p.page, p.limit, total) };
}

export async function buatPerjalanan(input: InputPerjalanan) {
  const p = await prisma.$transaction(async (tx) => {
    const jenis = await periksaLayananKelas(tx, input);
    return tx.perjalanan.create({ data: dataPerjalanan(input, jenis), select: pilihPerjalanan });
  }, OPSI_TRANSAKSI);
  return kePerjalanan(p);
}

/**
 * Satu transaksi (SPEC §3.3): kunciPerjalanan → aturan §3.2 → update.
 * waktuBerangkat/durasiMenit/layananId/kelas tidak bisa diubah kalau sudah ada pemesanan (409 PERJALANAN_DIPAKAI);
 * hargaPenuh bebas; kapasitas diisi ulang dari jenis layanan (yang baru, kalau layanannya berganti).
 */
export async function ubahPerjalanan(id: number, input: InputPerjalanan) {
  const p = await prisma.$transaction(async (tx) => {
    await kunciPerjalanan(tx, id);
    const lama = await tx.perjalanan.findUniqueOrThrow({
      where: { id },
      select: { layananId: true, kelas: true, waktuBerangkat: true, durasiMenit: true, layanan: { select: { jenis: true } } },
    });
    const jumlahPemesanan = await tx.pemesanan.count({ where: { perjalananId: id } });
    const intiBerubah =
      lama.waktuBerangkat.getTime() !== input.waktuBerangkat.getTime() ||
      lama.durasiMenit !== input.durasiMenit ||
      lama.layananId !== input.layananId ||
      lama.kelas !== input.kelas;
    if (jumlahPemesanan > 0 && intiBerubah) {
      throw errorKonflik("PERJALANAN_DIPAKAI", "Waktu, durasi, layanan, dan kelas tidak bisa diubah karena perjalanan ini sudah punya pemesanan");
    }
    const jenis =
      lama.layananId !== input.layananId || lama.kelas !== input.kelas ? await periksaLayananKelas(tx, input) : lama.layanan.jenis;
    return tx.perjalanan.update({ where: { id }, data: dataPerjalanan(input, jenis), select: pilihPerjalanan });
  }, OPSI_TRANSAKSI);
  return kePerjalanan(p);
}

export async function hapusPerjalanan(id: number): Promise<void> {
  const p = await prisma.perjalanan.findUnique({ where: { id }, select: { _count: { select: { pemesanan: true } } } });
  if (!p) throw errorTidakDitemukan("Perjalanan tidak ditemukan");
  if (p._count.pemesanan > 0) throw errorKonflik("MASIH_DIPAKAI", "Perjalanan sudah punya pemesanan");
  try {
    await prisma.perjalanan.delete({ where: { id } });
  } catch (e) {
    if (kodeErrorPrisma(e) === "P2003") throw errorKonflik("MASIH_DIPAKAI", "Perjalanan masih dipakai");
    throw e;
  }
}
