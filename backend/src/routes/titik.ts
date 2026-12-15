/** Titik: autocomplete publik dan CRUD admin (SPEC §5). /cari didaftarkan sebelum /:id. */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import type { Prisma } from "../generated/prisma/client.js";
import { idDariParam, skemaJenisTransportasi } from "../lib/skema.js";
import { validasi } from "../lib/validasi.js";
import { wajibMasuk, wajibPeran } from "../middleware/auth.js";
import { ambilTitik, buatTitik, daftarTitik, hapusTitik, skemaDaftarTitik, skemaTitik, ubahTitik } from "../services/titik.js";

export const ruteTitik = Router();

const MAKS_PER_GRUP = 10;
const urutId = (a: string, b: string) => a.localeCompare(b, "id");

const skemaCariTitik = z.object({
  q: z
    .string({ error: "Teks pencarian wajib diisi" })
    .trim()
    .min(1, { error: "Teks pencarian minimal 1 karakter" })
    .max(100, { error: "Teks pencarian maksimal 100 karakter" }),
  jenisTransportasi: skemaJenisTransportasi.optional(),
});

/** GET /titik/cari: grup wilayah (nama wilayah atau kota anggotanya cocok) dan grup titik (nama titik cocok). */
ruteTitik.get("/cari", async (req, res) => {
  const { q, jenisTransportasi } = validasi(skemaCariTitik, req.query);
  const cocok = { contains: q, mode: "insensitive" as const };
  const dilewati: Prisma.TitikWhereInput = jenisTransportasi ? { ruteTitik: { some: { layanan: { jenis: jenisTransportasi } } } } : {};

  const [wilayahCocok, titik] = await Promise.all([
    prisma.titik.findMany({
      where: { ...dilewati, wilayah: { not: null }, OR: [{ wilayah: cocok }, { kota: cocok }] },
      distinct: ["wilayah"],
      orderBy: { wilayah: "asc" },
      take: MAKS_PER_GRUP,
      select: { wilayah: true },
    }),
    prisma.titik.findMany({
      where: { ...dilewati, nama: cocok },
      orderBy: [{ nama: "asc" }, { id: "asc" }],
      take: MAKS_PER_GRUP,
      select: { id: true, nama: true, jenis: true, kota: true, wilayah: true },
    }),
  ]);

  const namaWilayah = wilayahCocok.map((w) => w.wilayah!);
  const anggota = await prisma.titik.findMany({
    where: { ...dilewati, wilayah: { in: namaWilayah } },
    distinct: ["wilayah", "kota"],
    select: { wilayah: true, kota: true },
  });
  const wilayah = namaWilayah.map((nama) => ({
    nama,
    contohKota: anggota.filter((a) => a.wilayah === nama).map((a) => a.kota).sort(urutId),
  }));
  res.json({ wilayah, titik });
});

const admin = [wajibMasuk, wajibPeran("ADMIN")];
const idTitik = (id: string | string[] | undefined) => idDariParam(typeof id === "string" ? id : undefined, "Titik tidak ditemukan");

ruteTitik.get("/", ...admin, async (req, res) => {
  res.json(await daftarTitik(validasi(skemaDaftarTitik, req.query)));
});

ruteTitik.post("/", ...admin, async (req, res) => {
  res.status(201).json(await buatTitik(validasi(skemaTitik, req.body)));
});

ruteTitik.get("/:id", ...admin, async (req, res) => {
  res.json(await ambilTitik(idTitik(req.params.id)));
});

ruteTitik.put("/:id", ...admin, async (req, res) => {
  const id = idTitik(req.params.id);
  res.json(await ubahTitik(id, validasi(skemaTitik, req.body)));
});

ruteTitik.delete("/:id", ...admin, async (req, res) => {
  await hapusTitik(idTitik(req.params.id));
  res.status(204).end();
});
