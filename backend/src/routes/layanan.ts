/** CRUD layanan + rute (admin, SPEC §5). GET /layanan/opsi ada di routes/opsi.ts dan dipasang lebih dulu. */
import { Router } from "express";
import { idDariParam } from "../lib/skema.js";
import { validasi } from "../lib/validasi.js";
import { wajibMasuk, wajibPeran } from "../middleware/auth.js";
import { ambilLayanan, buatLayanan, daftarLayanan, hapusLayanan, skemaDaftarLayanan, skemaLayanan, ubahLayanan } from "../services/layanan.js";

export const ruteLayanan = Router();
ruteLayanan.use(wajibMasuk, wajibPeran("ADMIN"));
const idLayanan = (id: string | string[] | undefined) => idDariParam(typeof id === "string" ? id : undefined, "Layanan tidak ditemukan");

ruteLayanan.get("/", async (req, res) => {
  res.json(await daftarLayanan(validasi(skemaDaftarLayanan, req.query)));
});

ruteLayanan.post("/", async (req, res) => {
  res.status(201).json(await buatLayanan(validasi(skemaLayanan, req.body)));
});

ruteLayanan.get("/:id", async (req, res) => {
  res.json(await ambilLayanan(idLayanan(req.params.id)));
});

ruteLayanan.put("/:id", async (req, res) => {
  const id = idLayanan(req.params.id);
  res.json(await ubahLayanan(id, validasi(skemaLayanan, req.body)));
});

ruteLayanan.delete("/:id", async (req, res) => {
  await hapusLayanan(idLayanan(req.params.id));
  res.status(204).end();
});
