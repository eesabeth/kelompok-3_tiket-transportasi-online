import express, { Router, type Express } from "express";
import { errorHandler, tidakDitemukan } from "./middleware/error.js";
import { ruteAuth } from "./routes/auth.js";
import { ruteDashboard } from "./routes/dashboard.js";
import { ruteLandmark } from "./routes/landmark.js";
import { ruteLayanan } from "./routes/layanan.js";
import { ruteLokasi } from "./routes/lokasi.js";
import { ruteSaranNaik } from "./routes/saranNaik.js";
import { ruteOpsi } from "./routes/opsi.js";
import { rutePemesanan } from "./routes/pemesanan.js";
import { rutePerjalanan } from "./routes/perjalanan.js";
import { ruteSaranTurun } from "./routes/saranTurun.js";
import { ruteTitik } from "./routes/titik.js";

export function createApp(): Express {
  const app = express();
  app.use(express.json());

  const api = Router();
  app.use("/api", api);
  api.use("/auth", ruteAuth);
  // Rute statis (/opsi, /operator, /layanan/opsi) sebelum rute ber-:id.
  api.use(ruteOpsi);
  api.use("/titik", ruteTitik);
  api.use("/layanan", ruteLayanan);
  api.use("/perjalanan", rutePerjalanan);
  api.use("/pemesanan", rutePemesanan);
  api.use("/dashboard", ruteDashboard);
  api.use("/landmark", ruteLandmark);
  api.use("/lokasi", ruteLokasi);
  api.use("/saran-naik", ruteSaranNaik);
  api.use("/saran-turun", ruteSaranTurun);

  app.use(tidakDitemukan);
  app.use(errorHandler);
  return app;
}
