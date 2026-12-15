/** Pilihan dropdown dari backend (SPEC §5): GET /opsi, GET /operator, GET /layanan/opsi. */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { JenisTitik, JenisTransportasi, StatusPemesanan, SumberData } from "../generated/prisma/enums.js";
import { skemaJenisTransportasi, skemaQOpsional } from "../lib/skema.js";
import { validasi } from "../lib/validasi.js";
import { wajibMasuk, wajibPeran } from "../middleware/auth.js";

export const ruteOpsi = Router();
const urutId = (a: string, b: string) => a.localeCompare(b, "id");

ruteOpsi.get("/opsi", async (_req, res) => {
  const [wilayah, kelas] = await Promise.all([
    prisma.titik.findMany({ where: { wilayah: { not: null } }, distinct: ["wilayah"], select: { wilayah: true } }),
    prisma.perjalanan.findMany({ distinct: ["layananId", "kelas"], select: { kelas: true, layanan: { select: { jenis: true } } } }),
  ]);
  const kelasPerJenis = (jenis: JenisTransportasi) =>
    [...new Set(kelas.filter((k) => k.layanan.jenis === jenis).map((k) => k.kelas))].sort(urutId);
  res.json({
    status: Object.values(StatusPemesanan),
    jenisTransportasi: Object.values(JenisTransportasi),
    jenisTitik: Object.values(JenisTitik),
    sumberData: Object.values(SumberData),
    wilayah: wilayah.map((w) => w.wilayah!).sort(urutId),
    kelas: { KERETA: kelasPerJenis("KERETA"), BUS: kelasPerJenis("BUS") },
  });
});

const skemaFilterJenis = z.object({ jenisTransportasi: skemaJenisTransportasi.optional() });

ruteOpsi.get("/operator", wajibMasuk, wajibPeran("ADMIN"), async (req, res) => {
  const { jenisTransportasi } = validasi(skemaFilterJenis, req.query);
  res.json(
    await prisma.operator.findMany({
      where: jenisTransportasi ? { jenis: jenisTransportasi } : {},
      orderBy: { nama: "asc" },
      select: { id: true, nama: true, jenis: true },
    }),
  );
});

const skemaLayananOpsi = skemaFilterJenis.extend({ q: skemaQOpsional });

ruteOpsi.get("/layanan/opsi", wajibMasuk, wajibPeran("ADMIN"), async (req, res) => {
  const { jenisTransportasi, q } = validasi(skemaLayananOpsi, req.query);
  const layanan = await prisma.layanan.findMany({
    where: {
      ...(jenisTransportasi ? { jenis: jenisTransportasi } : {}),
      ...(q ? { nama: { contains: q, mode: "insensitive" as const } } : {}),
    },
    orderBy: [{ nama: "asc" }, { id: "asc" }],
    take: 20,
    select: { id: true, nama: true, rute: { orderBy: { urutan: "asc" }, select: { titik: { select: { nama: true } } } } },
  });
  res.json(layanan.map((l) => ({ id: l.id, nama: l.nama, asal: l.rute[0]?.titik.nama ?? null, tujuan: l.rute.at(-1)?.titik.nama ?? null })));
});
