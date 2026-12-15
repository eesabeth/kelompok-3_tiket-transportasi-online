import { config } from "dotenv";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Folder paket backend, dihitung dari lokasi file ini (bukan dari cwd). */
export const BACKEND_DIR = resolve(fileURLToPath(new URL("../..", import.meta.url)));

/** `.env` di folder backend, bukan di cwd. Variabel yang sudah ada di environment tidak ditimpa. */
export const ENV_FILE = resolve(BACKEND_DIR, ".env");
config({ path: ENV_FILE, quiet: true });

/** UPLOAD_DIR relatif dihitung dari folder backend, supaya bukti tetap terbaca dari mana pun server dijalankan. */
export function pilihUploadDir(nilai: string | undefined): string {
  return resolve(BACKEND_DIR, nilai?.trim() || "uploads");
}

function angka(nilai: string | undefined, bawaan: number): number {
  if (nilai === undefined || nilai.trim() === "") return bawaan;
  const n = Number(nilai);
  if (!Number.isFinite(n)) throw new Error(`Nilai env tidak valid: ${nilai}`);
  return n;
}

export const konfigurasi = {
  jwtSecret: process.env.JWT_SECRET ?? "",
  batasBayarMenit: angka(process.env.BATAS_BAYAR_MENIT, 60),
  port: angka(process.env.PORT, 3000),
  uploadDir: pilihUploadDir(process.env.UPLOAD_DIR),
  /** Photon untuk "Tempat lain" (KEPUTUSAN #14); ganti ke alamat yang tidak bisa diakses untuk mensimulasikan Photon gagal. */
  photonUrl: process.env.PHOTON_URL?.trim() || "https://photon.komoot.io/api",
};

/** URL database yang dipakai Prisma Client. */
export function pilihDatabaseUrl(env: NodeJS.ProcessEnv): string {
  const url = env.DATABASE_URL?.trim() ?? "";
  if (!url) throw new Error("DATABASE_URL belum diisi (lihat .env.example)");
  return url;
}
