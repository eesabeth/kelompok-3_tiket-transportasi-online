import { Router } from "express";
import { validasi } from "../lib/validasi.js";
import { penggunaDari, wajibMasuk, wajibPeran } from "../middleware/auth.js";
import { ambilProfil, daftar, lengkapiProfil, masuk, skemaDaftar, skemaMasuk, skemaProfil } from "../services/auth.js";

export const ruteAuth = Router();

ruteAuth.post("/daftar", async (req, res) => {
  res.status(201).json(await daftar(validasi(skemaDaftar, req.body)));
});

ruteAuth.post("/masuk", async (req, res) => {
  res.json(await masuk(validasi(skemaMasuk, req.body)));
});

ruteAuth.get("/saya", wajibMasuk, async (req, res) => {
  res.json({ pengguna: await ambilProfil(penggunaDari(req)) });
});

ruteAuth.patch("/saya", wajibMasuk, wajibPeran("PENUMPANG"), async (req, res) => {
  res.json({ pengguna: await lengkapiProfil(penggunaDari(req), validasi(skemaProfil, req.body)) });
});
