/** Perjalanan: pencarian dan detail publik; daftar, tambah, ubah, hapus untuk admin (SPEC §5). */
import { Router } from "express";
import { z } from "zod";
import { idDariParam, skemaIdAngka } from "../lib/skema.js";
import { validasi } from "../lib/validasi.js";
import { masukOpsional, wajibMasuk, wajibPeran } from "../middleware/auth.js";
import { ambilDenahKursi } from "../services/kursi.js";
import { ambilDetailPerjalanan, cariPerjalanan, skemaCari } from "../services/pencarian.js";
import { buatPerjalanan, daftarPerjalanan, hapusPerjalanan, skemaDaftarPerjalanan, skemaPerjalanan, ubahPerjalanan } from "../services/perjalananAdmin.js";

export const rutePerjalanan = Router();
const admin = [wajibMasuk, wajibPeran("ADMIN")];
const idPerjalanan = (id: string | string[] | undefined) => idDariParam(typeof id === "string" ? id : undefined, "Perjalanan tidak ditemukan");

rutePerjalanan.get("/cari", async (req, res) => {
  res.json(await cariPerjalanan(validasi(skemaCari, req.query)));
});

const skemaSegmenDetail = z.object({
  asal: skemaIdAngka("Titik naik tidak valid").optional(),
  tujuan: skemaIdAngka("Titik turun tidak valid").optional(),
});

rutePerjalanan.get("/:id/kursi", masukOpsional, async (req, res) => {
  const id = idPerjalanan(req.params.id);
  const { asal, tujuan } = validasi(skemaSegmenDetail, req.query);
  res.vary("Authorization");
  res.set("Cache-Control", "private, no-store");
  const bolehLihat = req.pengguna?.role === "PENUMPANG" && req.pengguna.jenisKelamin === "PEREMPUAN";
  res.json(await ambilDenahKursi(id, asal, tujuan, bolehLihat));
});

rutePerjalanan.get("/:id", async (req, res) => {
  const id = idPerjalanan(req.params.id);
  const { asal, tujuan } = validasi(skemaSegmenDetail, req.query);
  res.json(await ambilDetailPerjalanan(id, asal, tujuan));
});

rutePerjalanan.get("/", ...admin, async (req, res) => {
  res.json(await daftarPerjalanan(validasi(skemaDaftarPerjalanan, req.query)));
});

rutePerjalanan.post("/", ...admin, async (req, res) => {
  res.status(201).json(await buatPerjalanan(validasi(skemaPerjalanan, req.body)));
});

rutePerjalanan.put("/:id", ...admin, async (req, res) => {
  const id = idPerjalanan(req.params.id);
  res.json(await ubahPerjalanan(id, validasi(skemaPerjalanan, req.body)));
});

rutePerjalanan.delete("/:id", ...admin, async (req, res) => {
  await hapusPerjalanan(idPerjalanan(req.params.id));
  res.status(204).end();
});
