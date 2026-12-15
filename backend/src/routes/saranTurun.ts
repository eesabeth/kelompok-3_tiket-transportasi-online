/** GET /saran-turun?landmarkId= atau ?lat=&lng=&nama= (publik, SPEC §5–§6, KEPUTUSAN #14). */
import { Router } from "express";
import { z } from "zod";
import { opsionalKosong, skemaIdAngka } from "../lib/skema.js";
import { validasi } from "../lib/validasi.js";
import { saranTurunLandmark, saranTurunLokasi } from "../services/saranTurun.js";

export const ruteSaranTurun = Router();

const koordinat = (label: string, batas: number) =>
  z.coerce
    .number({ error: `${label} harus angka` })
    .min(-batas, { error: `${label} harus antara −${batas} dan ${batas}` })
    .max(batas, { error: `${label} harus antara −${batas} dan ${batas}` });

const skemaSaranTurun = z
  .object({
    landmarkId: opsionalKosong(skemaIdAngka("ID tempat tidak valid")),
    lat: opsionalKosong(koordinat("Lintang", 90)),
    lng: opsionalKosong(koordinat("Bujur", 180)),
    nama: opsionalKosong(z.string().trim().min(1).max(150, { error: "Nama tempat maksimal 150 karakter" })),
  })
  .superRefine((v, ctx) => {
    const adaKoordinat = v.lat !== undefined || v.lng !== undefined;
    if (v.landmarkId !== undefined && adaKoordinat) {
      ctx.addIssue({ code: "custom", path: ["landmarkId"], message: "Pilih salah satu: landmarkId, atau lat dan lng" });
    } else if (v.landmarkId === undefined && !adaKoordinat) {
      ctx.addIssue({ code: "custom", path: ["landmarkId"], message: "landmarkId, atau lat dan lng, wajib diisi" });
    } else if (adaKoordinat) {
      if (v.lat === undefined) ctx.addIssue({ code: "custom", path: ["lat"], message: "Lintang wajib diisi bersama bujur" });
      if (v.lng === undefined) ctx.addIssue({ code: "custom", path: ["lng"], message: "Bujur wajib diisi bersama lintang" });
    }
  });

ruteSaranTurun.get("/", async (req, res) => {
  const p = validasi(skemaSaranTurun, req.query);
  if (p.landmarkId !== undefined) {
    res.json(await saranTurunLandmark(p.landmarkId));
    return;
  }
  res.json(await saranTurunLokasi({ lat: p.lat!, lng: p.lng!, nama: p.nama }));
});
