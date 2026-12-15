import type { Request, RequestHandler } from "express";
import type { Role } from "../generated/prisma/enums.js";
import { errorDilarang, errorTidakMasuk } from "../lib/errors.js";
import { verifikasiToken } from "../services/auth.js";
import type { Pengguna } from "../types/express.js";

/**
 * 401 kalau header `Authorization: Bearer <token>` tidak ada, rusak, kedaluwarsa, atau penggunanya sudah tidak ada /
 * role-nya berbeda dari database. Mengisi `req.pengguna`.
 */
export const wajibMasuk: RequestHandler = async (req, _res, next) => {
  const header = req.get("authorization") ?? "";
  const m = /^Bearer\s+(\S+)$/i.exec(header);
  if (!m) throw errorTidakMasuk();
  req.pengguna = await verifikasiToken(m[1]!);
  next();
};

/** Tamu boleh melihat denah umum. Jika token dikirim, tetap periksa seperti biasa. */
export const masukOpsional: RequestHandler = (req, res, next) =>
  req.get("authorization") ? wajibMasuk(req, res, next) : next();

/** 403 kalau peran pengguna tidak termasuk `peran`. Dipasang setelah `wajibMasuk`. */
export function wajibPeran(...peran: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.pengguna) throw errorTidakMasuk();
    if (!peran.includes(req.pengguna.role)) throw errorDilarang();
    next();
  };
}

/** Pengguna dari request yang sudah melewati `wajibMasuk`. */
export function penggunaDari(req: Request): Pengguna {
  if (!req.pengguna) throw errorTidakMasuk();
  return req.pengguna;
}
