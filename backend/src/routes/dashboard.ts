/** Dashboard admin (SPEC §5): parameter filter PERSIS sama dengan GET /pemesanan (skemaFilterPemesanan). */
import { Router } from "express";
import { validasi } from "../lib/validasi.js";
import { penggunaDari, wajibMasuk, wajibPeran } from "../middleware/auth.js";
import { ambilDashboard } from "../services/dashboard.js";
import { skemaFilterPemesanan } from "../services/filterPemesanan.js";

export const ruteDashboard = Router();

ruteDashboard.get("/", wajibMasuk, wajibPeran("ADMIN"), async (req, res) => {
  res.json(await ambilDashboard(validasi(skemaFilterPemesanan, req.query), penggunaDari(req)));
});
