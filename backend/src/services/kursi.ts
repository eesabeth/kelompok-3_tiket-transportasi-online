/** Denah kursi satu perjalanan untuk segmen tertentu (SPEC §5 `GET /perjalanan/:id/kursi`, KEPUTUSAN #13). */
import { prisma } from "../db.js";
import { susunDenah, type Denah } from "../domain/denah.js";
import { ambilKursiTerpakai, kursiTerpakai } from "../domain/kursi.js";
import type { JenisTransportasi } from "../generated/prisma/enums.js";
import { errorTidakDitemukan } from "../lib/errors.js";
import { ambilRute, validasiSegmen } from "./rute.js";

export type DenahKursiPerjalanan = {
  perjalananId: number;
  jenisTransportasi: JenisTransportasi;
  asalUrutan: number;
  tujuanUrutan: number;
  kapasitas: number;
  sisaKursi: number;
  kursiPerempuan?: string[];
  denah: Denah;
};

/**
 * Denah lengkap + status setiap kursi (TERSEDIA/TERISI) untuk segmen asal → tujuan.
 * Tanpa asal/tujuan: titik naik pertama → titik turun terakhir (sama seperti detail perjalanan).
 * Kursi terpakai dibaca dengan satu query (`ambilKursiTerpakai`), jadi `sisaKursi` selalu sama dengan jumlah kursi TERSEDIA.
 */
export async function ambilDenahKursi(id: number, asalTitikId?: number, tujuanTitikId?: number, bolehLihat = false): Promise<DenahKursiPerjalanan> {
  const p = await prisma.perjalanan.findUnique({ where: { id }, select: { id: true, layananId: true } });
  if (!p) throw errorTidakDitemukan("Perjalanan tidak ditemukan");
  const rute = (await ambilRute(prisma, [p.layananId])).get(p.layananId)!;
  const { asal, tujuan } = validasiSegmen(rute.titik, asalTitikId, tujuanTitikId, { asal: "asal", tujuan: "tujuan" });
  const [kursi] = await ambilKursiTerpakai(prisma, [{ perjalananId: p.id, asalUrutan: asal.urutan, tujuanUrutan: tujuan.urutan }], bolehLihat);
  return {
    perjalananId: p.id,
    jenisTransportasi: rute.layanan.jenis,
    asalUrutan: asal.urutan,
    tujuanUrutan: tujuan.urutan,
    kapasitas: kursi!.kapasitas,
    sisaKursi: kursi!.kapasitas - kursi!.terpakai.size,
    ...(bolehLihat ? { kursiPerempuan: [...kursiTerpakai(kursi!.pemakaian, asal.urutan, tujuan.urutan, true)] } : {}),
    denah: susunDenah(rute.layanan.jenis, kursi!.terpakai),
  };
}
