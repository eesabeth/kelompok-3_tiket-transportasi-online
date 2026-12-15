/**
 * CRUD layanan beserta RuteTitik (admin, SPEC §3.2, §5). Rute: minimal 2 titik, titik tidak berulang, urutan = posisi.
 * Rute, jenis, dan operator layanan yang sudah punya pemesanan tidak bisa diubah (409 LAYANAN_DIPAKAI); kelas yang
 * dipakai perjalanan tidak bisa dihapus (409 LAYANAN_DIPAKAI); jenis titik harus cocok dengan jenis layanan (400).
 */
import { z } from "zod";
import { prisma, type Tx } from "../db.js";
import { KAPASITAS_DENAH } from "../domain/denah.js";
import { PESAN_TITIK_TIDAK_COCOK, titikCocok } from "../domain/jenisTitik.js";
import { kunciLayanan } from "../domain/kunci.js";
import type { Prisma } from "../generated/prisma/client.js";
import { JenisTransportasi } from "../generated/prisma/enums.js";
import { errorKonflik, errorTidakDitemukan, errorValidasi, kodeErrorPrisma } from "../lib/errors.js";
import { metaHalaman, opsionalKosong, skemaHalaman, skemaJenisTransportasi, skemaQOpsional } from "../lib/skema.js";

const OPSI_TRANSAKSI = { timeout: 10_000 };
const idPositif = (pesan: string) => z.number({ error: pesan }).int({ error: pesan }).positive({ error: pesan });
const teksOpsional = (maks: number) =>
  z
    .string({ error: "Harus berupa teks" })
    .trim()
    .max(maks, { error: `Maksimal ${maks} karakter` })
    .nullish()
    .transform((v) => (v ? v : null));

export const skemaLayanan = z.object({
  operatorId: idPositif("Operator wajib dipilih"),
  jenis: z.enum(JenisTransportasi, { error: "Jenis transportasi harus KERETA atau BUS" }),
  nama: z.string({ error: "Nama wajib diisi" }).trim().min(2, { error: "Nama minimal 2 karakter" }).max(100, { error: "Nama maksimal 100 karakter" }),
  nomor: teksOpsional(20),
  kelasTersedia: z
    .array(z.string({ error: "Kelas harus berupa teks" }).trim().min(1, { error: "Nama kelas wajib diisi" }).max(50, { error: "Nama kelas maksimal 50 karakter" }), {
      error: "Kelas wajib diisi",
    })
    .min(1, { error: "Minimal 1 kelas" })
    .max(10, { error: "Maksimal 10 kelas" })
    .refine((k) => new Set(k).size === k.length, { error: "Kelas tidak boleh berulang" }),
  statusData: z.string({ error: "Status data wajib diisi" }).trim().min(1, { error: "Status data wajib diisi" }).max(50, { error: "Status data maksimal 50 karakter" }),
  sumber: z.array(z.string({ error: "Sumber harus berupa teks" }).trim().min(1, { error: "Sumber tidak boleh kosong" }).max(500), { error: "Sumber harus berupa daftar" }).max(20).default([]),
  catatan: teksOpsional(1000),
  aktif: z.boolean({ error: "Aktif harus true/false" }).default(true),
  rute: z
    .array(
      z.object({
        titikId: idPositif("Titik wajib dipilih"),
        bisaNaik: z.boolean({ error: "bisaNaik harus true/false" }),
        bisaTurun: z.boolean({ error: "bisaTurun harus true/false" }),
      }),
      { error: "Rute wajib diisi" },
    )
    .min(2, { error: "Rute minimal 2 titik" })
    .max(80, { error: "Rute maksimal 80 titik" })
    .superRefine((rute, ctx) => {
      const dilihat = new Set<number>();
      rute.forEach((r, i) => {
        if (dilihat.has(r.titikId)) ctx.addIssue({ code: "custom", path: [i, "titikId"], message: "Titik tidak boleh berulang dalam satu rute", input: r.titikId });
        dilihat.add(r.titikId);
      });
    }),
});
export type InputLayanan = z.infer<typeof skemaLayanan>;

export const skemaDaftarLayanan = z.object({
  q: skemaQOpsional,
  jenisTransportasi: opsionalKosong(skemaJenisTransportasi),
  ...skemaHalaman,
});

const pilihDetail = {
  id: true,
  operatorId: true,
  jenis: true,
  nama: true,
  nomor: true,
  kelasTersedia: true,
  statusData: true,
  sumber: true,
  catatan: true,
  aktif: true,
  operator: { select: { id: true, nama: true, jenis: true } },
  rute: {
    orderBy: { urutan: "asc" },
    select: { urutan: true, titikId: true, bisaNaik: true, bisaTurun: true, titik: { select: { id: true, nama: true, jenis: true, kota: true, wilayah: true } } },
  },
  _count: { select: { perjalanan: true } },
} satisfies Prisma.LayananSelect;

function keDetail({ _count, ...l }: Prisma.LayananGetPayload<{ select: typeof pilihDetail }>) {
  return { ...l, jumlahPerjalanan: _count.perjalanan };
}

/** Operator dan titik harus ada; operator sejenis dengan layanan; jenis titik cocok (§3.2). Semua masalah dilaporkan sekaligus (400). */
async function periksaRujukan(db: Tx | typeof prisma, input: InputLayanan): Promise<void> {
  const errors: Record<string, string> = {};
  const [operator, titik] = await Promise.all([
    db.operator.findUnique({ where: { id: input.operatorId }, select: { jenis: true } }),
    db.titik.findMany({ where: { id: { in: input.rute.map((r) => r.titikId) } }, select: { id: true, jenis: true } }),
  ]);
  if (!operator) errors.operatorId = "Operator tidak ditemukan";
  else if (operator.jenis !== input.jenis) errors.operatorId = `Operator ini untuk ${operator.jenis}, bukan ${input.jenis}`;
  const jenisTitik = new Map(titik.map((t) => [t.id, t.jenis]));
  input.rute.forEach((r, i) => {
    const jenis = jenisTitik.get(r.titikId);
    if (!jenis) errors[`rute.${i}.titikId`] = "Titik tidak ditemukan";
    else if (!titikCocok(input.jenis, jenis)) errors[`rute.${i}.titikId`] = PESAN_TITIK_TIDAK_COCOK[input.jenis];
  });
  if (Object.keys(errors).length > 0) throw errorValidasi(errors);
}

const dataLayanan = (input: InputLayanan) => ({
  operatorId: input.operatorId,
  jenis: input.jenis,
  nama: input.nama,
  nomor: input.nomor,
  kelasTersedia: input.kelasTersedia,
  statusData: input.statusData,
  sumber: input.sumber,
  catatan: input.catatan,
  aktif: input.aktif,
});

const dataRute = (input: InputLayanan) => input.rute.map((r, i) => ({ titikId: r.titikId, urutan: i + 1, bisaNaik: r.bisaNaik, bisaTurun: r.bisaTurun }));

export async function daftarLayanan(p: z.infer<typeof skemaDaftarLayanan>) {
  const where: Prisma.LayananWhereInput = {
    ...(p.q ? { nama: { contains: p.q, mode: "insensitive" as const } } : {}),
    ...(p.jenisTransportasi ? { jenis: p.jenisTransportasi } : {}),
  };
  const [total, data] = await Promise.all([
    prisma.layanan.count({ where }),
    prisma.layanan.findMany({
      where,
      orderBy: [{ nama: "asc" }, { id: "asc" }],
      skip: (p.page - 1) * p.limit,
      take: p.limit,
      select: {
        id: true,
        nama: true,
        nomor: true,
        jenis: true,
        aktif: true,
        kelasTersedia: true,
        statusData: true,
        operator: { select: { id: true, nama: true } },
        rute: { orderBy: { urutan: "asc" }, select: { titik: { select: { nama: true } } } },
        _count: { select: { perjalanan: true } },
      },
    }),
  ]);
  return {
    data: data.map(({ rute, _count, ...l }) => ({
      ...l,
      asal: rute[0]?.titik.nama ?? null,
      tujuan: rute.at(-1)?.titik.nama ?? null,
      jumlahTitik: rute.length,
      jumlahPerjalanan: _count.perjalanan,
    })),
    meta: metaHalaman(p.page, p.limit, total),
  };
}

export async function ambilLayanan(id: number) {
  const l = await prisma.layanan.findUnique({ where: { id }, select: pilihDetail });
  if (!l) throw errorTidakDitemukan("Layanan tidak ditemukan");
  return keDetail(l);
}

export async function buatLayanan(input: InputLayanan) {
  await periksaRujukan(prisma, input);
  const l = await prisma.layanan.create({ data: { ...dataLayanan(input), rute: { create: dataRute(input) } }, select: pilihDetail });
  return keDetail(l);
}

/**
 * PUT: nama, nomor, kelasTersedia (kecuali menghapus kelas yang dipakai perjalanan), statusData, sumber, catatan, aktif bebas diubah. Rute, jenis, dan operator hanya
 * boleh diubah kalau belum ada pemesanan di perjalanan layanan ini (SPEC §3.2): ketiganya mengubah arti pemesanan lama.
 */
export async function ubahLayanan(id: number, input: InputLayanan) {
  const l = await prisma.$transaction(async (tx) => {
    // Kunci semua perjalanan layanan ini supaya POST /pemesanan (yang juga mengunci baris perjalanan) tidak menyelip.
    await tx.$queryRaw`SELECT id FROM "Perjalanan" WHERE "layananId" = ${id} FOR UPDATE`;
    // Lalu baris Layanan: POST/ubah perjalanan (FOR SHARE) menunggu, jadi tidak ada perjalanan baru dengan kelas yang sedang dihapus.
    await kunciLayanan(tx, id, "UPDATE");
    const lama = await tx.layanan.findUnique({
      where: { id },
      select: { jenis: true, operatorId: true, kelasTersedia: true, rute: { orderBy: { urutan: "asc" }, select: { titikId: true, bisaNaik: true, bisaTurun: true } } },
    });
    if (!lama) throw errorTidakDitemukan("Layanan tidak ditemukan");
    await periksaRujukan(tx, input);

    const ruteSama =
      lama.rute.length === input.rute.length &&
      lama.rute.every((r, i) => r.titikId === input.rute[i]!.titikId && r.bisaNaik === input.rute[i]!.bisaNaik && r.bisaTurun === input.rute[i]!.bisaTurun);
    const kelasDihapus = lama.kelasTersedia.filter((k) => !input.kelasTersedia.includes(k));
    if (kelasDihapus.length > 0) {
      const dipakai = await tx.perjalanan.findMany({ where: { layananId: id, kelas: { in: kelasDihapus } }, distinct: ["kelas"], select: { kelas: true } });
      if (dipakai.length > 0) {
        throw errorKonflik("LAYANAN_DIPAKAI", `Kelas ${dipakai.map((d) => d.kelas).join(", ")} masih dipakai jadwal perjalanan, tidak bisa dihapus`);
      }
    }
    const intiBerubah = !ruteSama || lama.jenis !== input.jenis || lama.operatorId !== input.operatorId;
    if (intiBerubah && (await tx.pemesanan.count({ where: { perjalanan: { layananId: id } } })) > 0) {
      throw errorKonflik("LAYANAN_DIPAKAI", "Rute, jenis, dan operator tidak bisa diubah karena layanan ini sudah punya pemesanan");
    }
    if (!ruteSama) {
      await tx.ruteTitik.deleteMany({ where: { layananId: id } });
      await tx.ruteTitik.createMany({ data: dataRute(input).map((r) => ({ ...r, layananId: id })) });
    }
    // Kapasitas perjalanan selalu kapasitas denah jenis layanannya (KEPUTUSAN #13); layanan ini pasti belum punya pemesanan.
    if (lama.jenis !== input.jenis) {
      await tx.perjalanan.updateMany({ where: { layananId: id }, data: { kapasitas: KAPASITAS_DENAH[input.jenis] } });
    }
    return tx.layanan.update({ where: { id }, data: dataLayanan(input), select: pilihDetail });
  }, OPSI_TRANSAKSI);
  return keDetail(l);
}

export async function hapusLayanan(id: number): Promise<void> {
  const l = await prisma.layanan.findUnique({ where: { id }, select: { _count: { select: { perjalanan: true } } } });
  if (!l) throw errorTidakDitemukan("Layanan tidak ditemukan");
  if (l._count.perjalanan > 0) throw errorKonflik("MASIH_DIPAKAI", "Layanan masih punya jadwal perjalanan");
  try {
    await prisma.layanan.delete({ where: { id } });
  } catch (e) {
    if (kodeErrorPrisma(e) === "P2003") throw errorKonflik("MASIH_DIPAKAI", "Layanan masih dipakai");
    throw e;
  }
}
