/** GET /landmark/cari?q= (publik, SPEC §5, KEPUTUSAN #14). */
import { Router } from "express";
import { validasi } from "../lib/validasi.js";
import { skemaKueriTempat } from "../lib/skema.js";
import { cariLandmarkLokal } from "../services/landmark.js";

export const ruteLandmark = Router();

ruteLandmark.get("/cari", async (req, res) => {
  const { q } = validasi(skemaKueriTempat, req.query);
  res.json({ data: await cariLandmarkLokal(q) });
});
