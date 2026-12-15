import type { JenisKelamin, Role } from "../generated/prisma/enums.js";

/** Pengguna yang sedang masuk (dari JWT). Dipakai semua layanan untuk aturan kepemilikan dan peran. */
export type Pengguna = { id: number; role: Role; jenisKelamin?: JenisKelamin | null };

declare global {
  namespace Express {
    interface Request {
      /** Diisi `wajibMasuk`. */
      pengguna?: Pengguna;
    }
  }
}
