/** CRUD titik (admin, SPEC §5). Wilayah kosong diisi dari kota (§4.3); hapus titik yang dipakai → 409 MASIH_DIPAKAI. */
import { z } from "zod";
import { prisma } from "../db.js";
import { PESAN_TITIK_TIDAK_COCOK, titikCocok } from "../domain/jenisTitik.js";
import type { Prisma } from "../generated/prisma/client.js";
import { JenisTitik } from "../generated/prisma/enums.js";
import { errorKonflik, errorTidakDitemukan, errorValidasi, kodeErrorPrisma } from "../lib/errors.js";
import { metaHalaman, opsionalKosong, skemaHalaman, skemaQOpsional } from "../lib/skema.js";
import { wilayahDariKota } from "../lib/wilayah.js";

const teksOpsional = (maks: number, label: string) =>
  z
    .string({ error: `${label} harus berupa teks` })
    .trim()
    .max(maks, { error: `${label} maksimal ${maks} karakter` })
    .nullish()
    .transform((v) => (v ? v : null));

export const skemaTitik = z
  .object({
    nama: z.string({ error: "Nama wajib diisi" }).trim().min(2, { error: "Nama minimal 2 karakter" }).max(100, { error: "Nama maksimal 100 karakter" }),
    kode: teksOpsional(20, "Kode"),
    jenis: z.enum(JenisTitik, { error: "Jenis titik tidak dikenal" }),
    kota: z.string({ error: "Kota wajib diisi" }).trim().min(2, { error: "Kota minimal 2 karakter" }).max(100, { error: "Kota maksimal 100 karakter" }),
    wilayah: teksOpsional(100, "Wilayah"),
    lat: z.number({ error: "Lintang harus angka" }).min(-90, { error: "Lintang −90 sampai 90" }).max(90, { error: "Lintang −90 sampai 90" }).nullish(),
    lng: z.number({ error: "Bujur harus angka" }).min(-180, { error: "Bujur −180 sampai 180" }).max(180, { error: "Bujur −180 sampai 180" }).nullish(),
  })
  .superRefine((t, ctx) => {
    // Koordinat diisi berdua atau kosong berdua; error ditaruh di field yang kosong.
    const adaLat = t.lat !== null && t.lat !== undefined;
    const adaLng = t.lng !== null && t.lng !== undefined;
    if (adaLat && !adaLng) ctx.addIssue({ code: "custom", path: ["lng"], message: "Bujur wajib diisi bersama lintang", input: t.lng });
    if (adaLng && !adaLat) ctx.addIssue({ code: "custom", path: ["lat"], message: "Lintang wajib diisi bersama bujur", input: t.lat });
  });
export type InputTitik = z.infer<typeof skemaTitik>;

export const skemaDaftarTitik = z.object({
  q: skemaQOpsional,
  jenis: opsionalKosong(z.enum(JenisTitik, { error: "Jenis titik tidak dikenal" })),
  ...skemaHalaman,
});

const pilihTitik = {
  id: true,
  nama: true,
  kode: true,
  jenis: true,
  kota: true,
  wilayah: true,
  lat: true,
  lng: true,
  _count: { select: { ruteTitik: true } },
} satisfies Prisma.TitikSelect;

function keTitik({ _count, ...t }: Prisma.TitikGetPayload<{ select: typeof pilihTitik }>) {
  return { ...t, jumlahLayanan: _count.ruteTitik };
}

function dataTitik(input: InputTitik) {
  return {
    nama: input.nama,
    kode: input.kode,
    jenis: input.jenis,
    kota: input.kota,
    wilayah: input.wilayah ?? wilayahDariKota(input.kota),
    lat: input.lat ?? null,
    lng: input.lng ?? null,
  };
}

/** Pelanggaran unik (jenis, nama, kota) → 400 errors.nama. */
async function tanganiGanda<T>(kerja: () => Promise<T>): Promise<T> {
  try {
    return await kerja();
  } catch (e) {
    if (kodeErrorPrisma(e) === "P2002") throw errorValidasi({ nama: "Titik dengan jenis, nama, dan kota yang sama sudah ada" });
    throw e;
  }
}

export async function daftarTitik(p: z.infer<typeof skemaDaftarTitik>) {
  const cocok = p.q ? { contains: p.q, mode: "insensitive" as const } : undefined;
  const where: Prisma.TitikWhereInput = {
    ...(cocok ? { OR: [{ nama: cocok }, { kota: cocok }, { kode: cocok }] } : {}),
    ...(p.jenis ? { jenis: p.jenis } : {}),
  };
  const [total, data] = await Promise.all([
    prisma.titik.count({ where }),
    prisma.titik.findMany({ where, orderBy: [{ nama: "asc" }, { id: "asc" }], skip: (p.page - 1) * p.limit, take: p.limit, select: pilihTitik }),
  ]);
  return { data: data.map(keTitik), meta: metaHalaman(p.page, p.limit, total) };
}

export async function ambilTitik(id: number) {
  const t = await prisma.titik.findUnique({ where: { id }, select: pilihTitik });
  if (!t) throw errorTidakDitemukan("Titik tidak ditemukan");
  return keTitik(t);
}

export async function buatTitik(input: InputTitik) {
  return keTitik(await tanganiGanda(() => prisma.titik.create({ data: dataTitik(input), select: pilihTitik })));
}

/** Ganti jenis titik hanya kalau tetap cocok dengan semua layanan yang melewatinya (§3.2) → 400 errors.jenis. */
export async function ubahTitik(id: number, input: InputTitik) {
  const lama = await ambilTitik(id);
  if (lama.jenis !== input.jenis) {
    const layanan = await prisma.layanan.findMany({ where: { rute: { some: { titikId: id } } }, select: { nama: true, jenis: true } });
    const bentrok = layanan.find((l) => !titikCocok(l.jenis, input.jenis));
    if (bentrok) throw errorValidasi({ jenis: `${PESAN_TITIK_TIDAK_COCOK[bentrok.jenis]}; titik ini dipakai ${bentrok.nama}` });
  }
  return keTitik(await tanganiGanda(() => prisma.titik.update({ where: { id }, data: dataTitik(input), select: pilihTitik })));
}

export async function hapusTitik(id: number): Promise<void> {
  const t = await prisma.titik.findUnique({
    where: { id },
    select: { _count: { select: { ruteTitik: true, pemesananAsal: true, pemesananTujuan: true, landmarkTitik: true } } },
  });
  if (!t) throw errorTidakDitemukan("Titik tidak ditemukan");
  const c = t._count;
  if (c.ruteTitik + c.pemesananAsal + c.pemesananTujuan + c.landmarkTitik > 0) {
    throw errorKonflik("MASIH_DIPAKAI", "Titik masih dipakai rute layanan, pemesanan, atau landmark");
  }
  try {
    await prisma.titik.delete({ where: { id } });
  } catch (e) {
    if (kodeErrorPrisma(e) === "P2003") throw errorKonflik("MASIH_DIPAKAI", "Titik masih dipakai");
    throw e;
  }
}
