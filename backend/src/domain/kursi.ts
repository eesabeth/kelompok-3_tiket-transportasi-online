/**
 * Kursi terpakai dan sisa kursi per segmen (SPEC §3.1, KEPUTUSAN #13). SATU-SATUNYA tempat menghitung sisa kursi.
 */
import type { Db } from "../db.js";
import type { StatusPemesanan } from "../generated/prisma/enums.js";

export type PermintaanSisa = { perjalananId: number; asalUrutan: number; tujuanUrutan: number };

/**
 * Status yang memakai kursi: kursi dikunci SEJAK DIPESAN sampai pemesanan selesai.
 * DITOLAK, DIBATALKAN, dan KEDALUWARSA melepas kursinya.
 */
export const STATUS_MEMAKAI_KURSI: readonly StatusPemesanan[] = ["MENUNGGU_PEMBAYARAN", "MENUNGGU_VERIFIKASI", "DIKONFIRMASI", "SELESAI"];

/** Status yang sudah dikonfirmasi admin; pengaman kursi di transaksi Terima hanya membandingkan dengan ini (SPEC §3.3). */
export const STATUS_TERKONFIRMASI: readonly StatusPemesanan[] = ["DIKONFIRMASI", "SELESAI"];

/** Kursi yang dipakai satu pemesanan pada segmennya. */
export type PemakaianKursi = { pemesananId: number; status: StatusPemesanan; asalUrutan: number; tujuanUrutan: number; kursi: string[]; kursiPerempuan?: string[] };

/** Segmen [a1, t1) dan [a2, t2) tumpang-tindih kalau a1 < t2 && t1 > a2. */
export function segmenTumpangTindih(a1: number, t1: number, a2: number, t2: number): boolean {
  return a1 < t2 && t1 > a2;
}

/** Himpunan kode kursi yang terpakai untuk segmen [asalUrutan, tujuanUrutan). */
export function kursiTerpakai(pemakaian: readonly PemakaianKursi[], asalUrutan: number, tujuanUrutan: number, hanyaPerempuan = false): Set<string> {
  const terpakai = new Set<string>();
  for (const p of pemakaian) {
    if (!segmenTumpangTindih(p.asalUrutan, p.tujuanUrutan, asalUrutan, tujuanUrutan)) continue;
    for (const k of hanyaPerempuan ? (p.kursiPerempuan ?? []) : p.kursi) terpakai.add(k);
  }
  return terpakai;
}

/** kapasitas − |kursi terpakai di segmen tumpang-tindih| = jumlah kursi yang masih bisa dipilih untuk SELURUH segmen. */
export function sisaSegmen(kapasitas: number, pemakaian: readonly PemakaianKursi[], asalUrutan: number, tujuanUrutan: number): number {
  return kapasitas - kursiTerpakai(pemakaian, asalUrutan, tujuanUrutan).size;
}

export type KursiTerpakaiPerjalanan = { kapasitas: number; terpakai: Set<string>; pemakaian: PemakaianKursi[] };

/**
 * Batch: SATU query untuk semua perjalanan (pemesanan berstatus pemakai kursi + kode kursi penumpangnya),
 * hasil sejajar urutan `permintaan`.
 */
export async function ambilKursiTerpakai(db: Db, permintaan: PermintaanSisa[], sertakanPerempuan = false): Promise<KursiTerpakaiPerjalanan[]> {
  if (permintaan.length === 0) return [];
  const ids = [...new Set(permintaan.map((p) => p.perjalananId))];
  const perjalanan = await db.perjalanan.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      kapasitas: true,
      pemesanan: {
        where: { status: { in: [...STATUS_MEMAKAI_KURSI] } },
        select: { id: true, status: true, asalUrutan: true, tujuanUrutan: true, penumpang: { select: { kodeKursi: true, jenisKelamin: sertakanPerempuan } } },
      },
    },
  });
  const perId = new Map(
    perjalanan.map((p) => [
      p.id,
      {
        kapasitas: p.kapasitas,
        pemakaian: p.pemesanan.map((m) => ({
          pemesananId: m.id,
          status: m.status,
          asalUrutan: m.asalUrutan,
          tujuanUrutan: m.tujuanUrutan,
          ...(sertakanPerempuan ? { kursiPerempuan: m.penumpang.filter((x) => x.jenisKelamin === "PEREMPUAN").map((x) => x.kodeKursi) } : {}),
          kursi: m.penumpang.map((x) => x.kodeKursi),
        })),
      },
    ]),
  );
  return permintaan.map((q) => {
    const p = perId.get(q.perjalananId);
    if (!p) throw new Error(`Perjalanan ${q.perjalananId} tidak ditemukan`);
    return { kapasitas: p.kapasitas, pemakaian: p.pemakaian, terpakai: kursiTerpakai(p.pemakaian, q.asalUrutan, q.tujuanUrutan) };
  });
}

/** Sisa kursi per permintaan (satu query), hasil sejajar urutan `permintaan`. */
export async function hitungSisaKursi(db: Db, permintaan: PermintaanSisa[]): Promise<number[]> {
  return (await ambilKursiTerpakai(db, permintaan)).map((k) => k.kapasitas - k.terpakai.size);
}
