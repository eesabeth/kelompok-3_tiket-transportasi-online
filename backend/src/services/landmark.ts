/** Pencarian landmark lokal (GET /landmark/cari, SPEC §5–§6). Landmark ±90 baris: diambil semua, disaring di Node. */
import { prisma } from "../db.js";
import { cariLandmark } from "../domain/cariLandmark.js";

export type HasilCariLandmark = { id: number; nama: string; kategori: string; kota: string; wilayah: string | null };

export async function cariLandmarkLokal(q: string): Promise<HasilCariLandmark[]> {
  const semua = await prisma.landmark.findMany({
    select: { id: true, nama: true, alias: true, kategori: true, kota: true, wilayah: true },
    orderBy: { id: "asc" },
  });
  return cariLandmark(q, semua).map(({ id, nama, kategori, kota, wilayah }) => ({ id, nama, kategori, kota, wilayah }));
}
