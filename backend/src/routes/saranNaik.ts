/** GET /saran-naik?landmarkId= (publik): titik naik dekat tempat, untuk kolom Asal (SPEC §5). */
import { Router } from "express";
import { z } from "zod";
import { skemaIdAngka } from "../lib/skema.js";
import { validasi } from "../lib/validasi.js";
import { saranNaikLandmark } from "../services/saranTurun.js";

export const ruteSaranNaik = Router();

const skemaSaranNaik = z.object({ landmarkId: skemaIdAngka("ID tempat tidak valid") });

ruteSaranNaik.get("/", async (req, res) => {
  const { landmarkId } = validasi(skemaSaranNaik, req.query);
  res.json(await saranNaikLandmark(landmarkId));
});
