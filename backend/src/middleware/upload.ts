/** Unggahan bukti bayar (SPEC §5): field `bukti`, jpg/png/pdf ≤ 2 MB, nama file acak, disimpan di UPLOAD_DIR. */
import type { RequestHandler } from "express";
import multer from "multer";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { extname } from "node:path";
import { konfigurasi } from "../config/env.js";
import { errorValidasi } from "../lib/errors.js";

export const BATAS_UKURAN_BUKTI = 2 * 1024 * 1024;

/** Ekstensi yang diterima → mimetype yang harus cocok (Keputusan implementasi #10: ekstensi DAN mimetype). */
export const TIPE_BUKTI: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".pdf": "application/pdf",
};

const PESAN_TIPE = "File harus berupa jpg, png, atau pdf";

const unggah = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      mkdirSync(konfigurasi.uploadDir, { recursive: true });
      cb(null, konfigurasi.uploadDir);
    },
    filename: (_req, file, cb) => cb(null, `bukti-${randomBytes(16).toString("hex")}${extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: BATAS_UKURAN_BUKTI, files: 1 },
  fileFilter: (_req, file, cb) => {
    const tipe = TIPE_BUKTI[extname(file.originalname).toLowerCase()];
    if (tipe && tipe === file.mimetype) cb(null, true);
    else cb(errorValidasi({ bukti: PESAN_TIPE }));
  },
}).single("bukti");

const PESAN_MULTER: Partial<Record<multer.ErrorCode, string>> = {
  LIMIT_FILE_SIZE: "Ukuran file maksimal 2 MB",
  LIMIT_FILE_COUNT: "Kirim satu file saja",
  LIMIT_UNEXPECTED_FILE: "File harus dikirim di field bukti",
};

/** Error multer atau file tidak ada → 400 `{ errors: { bukti } }`. */
export const uploadBukti: RequestHandler = (req, res, next) => {
  unggah(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) return next(errorValidasi({ bukti: PESAN_MULTER[err.code] ?? "Unggahan tidak valid" }));
    if (err) return next(err);
    if (!req.file) return next(errorValidasi({ bukti: "File bukti wajib diunggah" }));
    next();
  });
};
