/**
 * Dashboard admin (SPEC §5). Rekap memakai buildFilterPemesanan yang SAMA dengan GET /pemesanan,
 * jadi angka selalu cocok dengan seluruh baris daftar untuk filter yang sama (§8.3).
 */
import { prisma } from "../db.js";
import { hitungSisaKursi } from "../domain/kursi.js";
import type { Prisma } from "../generated/prisma/client.js";
import { StatusPemesanan, type JenisTransportasi } from "../generated/prisma/enums.js";
import { tambahMenit } from "../lib/waktu.js";
import type { Pengguna } from "../types/express.js";
import { buildFilterPemesanan, keRingkasan, pilihRingkasan, type ParamFilterPemesanan, type RingkasanPemesanan } from "./filterPemesanan.js";

const JUMLAH_ANTREAN = 5;
const JUMLAH_OKUPANSI = 5;
const HORIZON_OKUPANSI_MENIT = 7 * 24 * 60;

export type OkupansiPerjalanan = {
  perjalananId: number;
  layanan: { nama: string; jenis: JenisTransportasi };
  kelas: string;
  waktuBerangkat: string;
  kapasitas: number;
  terisi: number;
  persen: number;
};

export type Dashboard = {
  perStatus: Record<StatusPemesanan, number>;
  perJenis: Record<JenisTransportasi, number>;
  pendapatanTerkonfirmasi: number;
  antreanVerifikasi: { jumlah: number; tertua: RingkasanPemesanan[] };
  okupansiTertinggi: OkupansiPerjalanan[];
  diperbaruiPada: string;
};

const dan = (...syarat: Prisma.PemesananWhereInput[]): Prisma.PemesananWhereInput => ({ AND: syarat });

/**
 * 5 perjalanan belum berangkat dengan waktuBerangkat ≤ 7 hari ke depan, okupansi = kapasitas − sisa(1, jumlahTitik),
 * urut persen tertinggi lalu berangkat terdekat. Hanya memakai filter jenisTransportasi; satu panggilan hitungSisaKursi.
 */
async function okupansiTertinggi(jenisTransportasi: JenisTransportasi | undefined, now: Date): Promise<OkupansiPerjalanan[]> {
  const perjalanan = await prisma.perjalanan.findMany({
    where: {
      waktuBerangkat: { gt: now, lte: tambahMenit(now, HORIZON_OKUPANSI_MENIT) },
      ...(jenisTransportasi ? { layanan: { jenis: jenisTransportasi } } : {}),
    },
    select: {
      id: true,
      kelas: true,
      waktuBerangkat: true,
      kapasitas: true,
      layanan: { select: { nama: true, jenis: true, _count: { select: { rute: true } } } },
    },
  });
  const sisa = await hitungSisaKursi(
    prisma,
    perjalanan.map((p) => ({ perjalananId: p.id, asalUrutan: 1, tujuanUrutan: p.layanan._count.rute })),
  );
  return perjalanan
    .map((p, i) => {
      const terisi = p.kapasitas - sisa[i]!;
      return { p, terisi, rasio: p.kapasitas > 0 ? terisi / p.kapasitas : 0 };
    })
    .sort((a, b) => b.rasio - a.rasio || a.p.waktuBerangkat.getTime() - b.p.waktuBerangkat.getTime() || a.p.id - b.p.id)
    .slice(0, JUMLAH_OKUPANSI)
    .map(({ p, terisi, rasio }) => ({
      perjalananId: p.id,
      layanan: { nama: p.layanan.nama, jenis: p.layanan.jenis },
      kelas: p.kelas,
      waktuBerangkat: p.waktuBerangkat.toISOString(),
      kapasitas: p.kapasitas,
      terisi,
      persen: Math.round(rasio * 1000) / 10,
    }));
}

export async function ambilDashboard(filter: ParamFilterPemesanan, pengguna: Pengguna, now: Date = new Date()): Promise<Dashboard> {
  const where = buildFilterPemesanan(filter, pengguna);
  const menunggu = dan(where, { status: "MENUNGGU_VERIFIKASI" });

  const [perStatus, kereta, bus, pendapatan, jumlahAntrean, tertua, okupansi] = await Promise.all([
    prisma.pemesanan.groupBy({ by: ["status"], where, _count: { _all: true } }),
    prisma.pemesanan.count({ where: dan(where, { perjalanan: { layanan: { jenis: "KERETA" } } }) }),
    prisma.pemesanan.count({ where: dan(where, { perjalanan: { layanan: { jenis: "BUS" } } }) }),
    prisma.pemesanan.aggregate({ where: dan(where, { status: { in: ["DIKONFIRMASI", "SELESAI"] } }), _sum: { totalHarga: true } }),
    prisma.pemesanan.count({ where: menunggu }),
    prisma.pemesanan.findMany({
      where: menunggu,
      orderBy: [{ buktiDiunggahPada: { sort: "asc", nulls: "last" } }, { id: "asc" }],
      take: JUMLAH_ANTREAN,
      select: pilihRingkasan,
    }),
    okupansiTertinggi(filter.jenisTransportasi, now),
  ]);

  const jumlahPerStatus = Object.fromEntries(Object.values(StatusPemesanan).map((s) => [s, 0])) as Record<StatusPemesanan, number>;
  for (const g of perStatus) jumlahPerStatus[g.status] = g._count._all;

  return {
    perStatus: jumlahPerStatus,
    perJenis: { KERETA: kereta, BUS: bus },
    pendapatanTerkonfirmasi: pendapatan._sum.totalHarga ?? 0,
    antreanVerifikasi: { jumlah: jumlahAntrean, tertua: tertua.map(keRingkasan) },
    okupansiTertinggi: okupansi,
    diperbaruiPada: now.toISOString(),
  };
}
