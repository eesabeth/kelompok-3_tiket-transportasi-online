/** Kunci baris (SPEC §3.2): perjalanan untuk Terima, POST /pemesanan, ubah perjalanan; layanan untuk kelas/aktif. */
import type { Tx } from "../db.js";
import { errorTidakDitemukan } from "../lib/errors.js";

/** `SELECT id FROM "Perjalanan" WHERE id = $1 FOR UPDATE`. Transaksi lain yang mengunci baris yang sama menunggu. */
export async function kunciPerjalanan(tx: Tx, perjalananId: number): Promise<void> {
  const baris = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM "Perjalanan" WHERE id = ${perjalananId} FOR UPDATE`;
  if (baris.length === 0) throw errorTidakDitemukan("Perjalanan tidak ditemukan");
}

/**
 * Kunci baris Layanan. PUT /layanan memakai "UPDATE"; buat/ubah perjalanan memakai "SHARE" sebelum membaca
 * `aktif`/`kelasTersedia`, sehingga kelas tidak bisa dihapus (atau layanan dinonaktifkan) di tengah pemeriksaan itu.
 * Tidak melempar 404: pemanggil yang memeriksa keberadaan layanan.
 */
export async function kunciLayanan(tx: Tx, layananId: number, mode: "UPDATE" | "SHARE"): Promise<void> {
  if (mode === "UPDATE") await tx.$queryRaw`SELECT id FROM "Layanan" WHERE id = ${layananId} FOR UPDATE`;
  else await tx.$queryRaw`SELECT id FROM "Layanan" WHERE id = ${layananId} FOR SHARE`;
}
