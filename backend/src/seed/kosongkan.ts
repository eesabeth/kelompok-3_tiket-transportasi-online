/**
 * Seed mengosongkan tabel aplikasinya sendiri (pengganti `prisma migrate reset`, yang diblokir untuk agen; PLAN Fase I).
 * Hanya untuk DATABASE_URL dev: menolak di Vitest dan kalau URL-nya kosong atau sama dengan DATABASE_URL_TEST.
 */
import type { Db } from "../db.js";

/** 11 tabel SPEC §2. Tabel `_prisma_migrations` tidak disentuh. */
export const TABEL_APLIKASI = [
  "User",
  "Operator",
  "Titik",
  "Layanan",
  "RuteTitik",
  "Perjalanan",
  "Pemesanan",
  "Penumpang",
  "LogStatus",
  "Landmark",
  "LandmarkTitik",
] as const;

export function pastikanBukanDbTest(env: Record<string, string | undefined>): void {
  if (env.VITEST) throw new Error("Seed tidak boleh dijalankan di dalam Vitest (database test diisi oleh test sendiri)");
  const url = env.DATABASE_URL?.trim() ?? "";
  if (!url) throw new Error("DATABASE_URL kosong; seed hanya mengisi database dev (lihat .env.example)");
  const urlTest = env.DATABASE_URL_TEST?.trim() ?? "";
  if (urlTest && url === urlTest) {
    throw new Error("DATABASE_URL sama dengan DATABASE_URL_TEST; seed menolak mengosongkan database test");
  }
}

/** TRUNCATE semua tabel aplikasi dan ulang id dari 1, dalam satu perintah. */
export async function kosongkanTabel(db: Db): Promise<void> {
  await db.$executeRawUnsafe(`TRUNCATE ${TABEL_APLIKASI.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`);
}
