/** GET /lokasi/cari?q= (publik, KEPUTUSAN #14): "Tempat lain" dari Photon lewat backend. */
import { Router } from "express";
import { skemaKueriTempat } from "../lib/skema.js";
import { validasi } from "../lib/validasi.js";
import { cariLokasi } from "../services/lokasi.js";

export const ruteLokasi = Router();

ruteLokasi.get("/cari", async (req, res) => {
  const { q } = validasi(skemaKueriTempat, req.query);
  res.json(await cariLokasi(q));
});
