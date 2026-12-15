/** Pemesanan (SPEC §5). */
import { Router, type Request } from "express";
import { validasi } from "../lib/validasi.js";
import { penggunaDari, wajibMasuk, wajibPeran } from "../middleware/auth.js";
import { uploadBukti } from "../middleware/upload.js";
import { daftarPemesanan, skemaDaftarPemesanan } from "../services/filterPemesanan.js";
import {
  ambilPemesanan,
  batalkanPemesanan,
  buatPemesanan,
  kirimBukti,
  skemaPemesanan,
  skemaTolak,
  tandaiSelesai,
  terimaPembayaran,
  tolakPembayaran,
  unggahBukti,
} from "../services/pemesanan.js";

export const rutePemesanan = Router();
/** Parameter :kode (Express 5 mengetik params sebagai string | string[] setelah middleware generik). */
const kodeDari = (req: Request) => String(req.params.kode);
rutePemesanan.use(wajibMasuk);

rutePemesanan.post("/", wajibPeran("PENUMPANG"), async (req, res) => {
  res.status(201).json(await buatPemesanan(validasi(skemaPemesanan, req.body), penggunaDari(req)));
});

rutePemesanan.get("/", async (req, res) => {
  res.json(await daftarPemesanan(validasi(skemaDaftarPemesanan, req.query), penggunaDari(req)));
});

rutePemesanan.get("/:kode", async (req, res) => {
  res.json(await ambilPemesanan(kodeDari(req), penggunaDari(req)));
});

rutePemesanan.post("/:kode/bukti", wajibPeran("PENUMPANG"), uploadBukti, async (req, res) => {
  res.json(await unggahBukti(kodeDari(req), penggunaDari(req), req.file!));
});

// Folder uploads TIDAK disajikan statis: file hanya lewat endpoint ini (pemilik/admin).
rutePemesanan.get("/:kode/bukti", async (req, res) => {
  const bukti = await kirimBukti(kodeDari(req), penggunaDari(req));
  // Path berasal dari server (bukan input); dotfiles "allow" supaya file tetap terkirim walau UPLOAD_DIR berada di folder berawalan titik.
  res.sendFile(bukti.path, { dotfiles: "allow", headers: { "Content-Type": bukti.mimetype, "X-Content-Type-Options": "nosniff" } });
});

rutePemesanan.post("/:kode/batalkan", wajibPeran("PENUMPANG"), async (req, res) => {
  res.json(await batalkanPemesanan(kodeDari(req), penggunaDari(req)));
});

rutePemesanan.post("/:kode/terima", wajibPeran("ADMIN"), async (req, res) => {
  res.json(await terimaPembayaran({ kode: kodeDari(req), adminId: penggunaDari(req).id }));
});

rutePemesanan.post("/:kode/tolak", wajibPeran("ADMIN"), async (req, res) => {
  const { alasan } = validasi(skemaTolak, req.body ?? {});
  res.json(await tolakPembayaran({ kode: kodeDari(req), adminId: penggunaDari(req).id, alasan }));
});

rutePemesanan.post("/:kode/selesai", wajibPeran("ADMIN"), async (req, res) => {
  res.json(await tandaiSelesai({ kode: kodeDari(req), adminId: penggunaDari(req).id }));
});
