/** Pencarian perjalanan per titik/wilayah dan detail perjalanan (SPEC §3.1, §3.4, §3.5, §5). */
import { z } from "zod";
import { prisma } from "../db.js";
import { hitungHargaPerOrang } from "../domain/harga.js";
import { hitungSisaKursi } from "../domain/kursi.js";
import { perkiraanWaktuTitik } from "../domain/perkiraan.js";
import type { JenisTransportasi, SumberData } from "../generated/prisma/enums.js";
import type { Prisma } from "../generated/prisma/client.js";
import { errorTidakDitemukan, errorValidasi } from "../lib/errors.js";
import { skemaJenisTransportasi } from "../lib/skema.js";
import { awalHariWIB, skemaTanggal, tambahHari, tambahMenit, tanggalWIB } from "../lib/waktu.js";
import { ambilRute, pilihSegmen, skemaKriteria, validasiSegmen, type KriteriaTitik, type TitikRuteLengkap } from "./rute.js";

export const skemaCari = z.object({
  asal: skemaKriteria,
  tujuan: skemaKriteria,
  tanggal: z.string({ error: "Tanggal wajib diisi" }).pipe(skemaTanggal),
  jenisTransportasi: skemaJenisTransportasi.optional(),
  kelas: z
    .string({ error: "Kelas harus berupa teks" })
    .trim()
    .max(50, { error: "Kelas maksimal 50 karakter" })
    .optional()
    .transform((k) => (k ? k : undefined)),
  sort: z.enum(["berangkat", "harga", "durasi"], { error: "Urutan harus berangkat, harga, atau durasi" }).default("berangkat"),
  order: z.enum(["asc", "desc"], { error: "Arah urutan harus asc atau desc" }).default("asc"),
});
export type ParamCari = z.infer<typeof skemaCari>;

export type TitikSegmen = { titikId: number; nama: string; urutan: number; waktu: string; perkiraan: boolean };

export type HasilCari = {
  perjalananId: number;
  layanan: { id: number; nama: string; jenis: JenisTransportasi; operator: string; asal: string; tujuan: string };
  kelas: string;
  asal: TitikSegmen;
  tujuan: TitikSegmen;
  durasiMenit: number;
  hargaPerOrang: number;
  sisaKursi: number;
  sudahBerangkat: boolean;
  sumberJadwal: SumberData;
};

type PerjalananWaktu = { waktuBerangkat: Date; durasiMenit: number };

/** Perkiraan waktu di titik urutan `urutan` (SPEC §3.4). */
function waktuDi(p: PerjalananWaktu, urutan: number, jumlahTitik: number): Date {
  return perkiraanWaktuTitik({ waktuBerangkat: p.waktuBerangkat, durasiMenit: p.durasiMenit, urutan, jumlahTitik });
}

function titikSegmen(t: TitikRuteLengkap, waktu: Date, jumlahTitik: number): TitikSegmen {
  return { titikId: t.titikId, nama: t.nama, urutan: t.urutan, waktu: waktu.toISOString(), perkiraan: t.urutan !== 1 && t.urutan !== jumlahTitik };
}

const menitAntara = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 60_000);

function filterRute(k: KriteriaTitik): Prisma.RuteTitikWhereInput {
  return k.jenis === "titik" ? { titikId: k.id } : { titik: { wilayah: { equals: k.nama, mode: "insensitive" } } };
}

/** titik:<id> atau wilayah:<nama> yang tidak ada di data → 400 pada field-nya. */
async function pastikanKriteriaAda(kriteria: { asal: KriteriaTitik; tujuan: KriteriaTitik }): Promise<void> {
  const errors: Record<string, string> = {};
  await Promise.all(
    (["asal", "tujuan"] as const).map(async (field) => {
      const k = kriteria[field];
      const ada =
        k.jenis === "titik"
          ? await prisma.titik.count({ where: { id: k.id } })
          : await prisma.titik.count({ where: { wilayah: { equals: k.nama, mode: "insensitive" } } });
      if (!ada) errors[field] = k.jenis === "titik" ? "Titik tidak ditemukan" : "Wilayah tidak ditemukan";
    }),
  );
  if (Object.keys(errors).length > 0) throw errorValidasi(errors);
}

export async function cariPerjalanan(params: ParamCari, now: Date = new Date()): Promise<HasilCari[]> {
  const { asal, tujuan, tanggal } = params;
  await pastikanKriteriaAda({ asal, tujuan });

  // 1. Layanan aktif yang rutenya memuat titik asal dan tujuan, lalu pilih segmennya.
  const layanan = await prisma.layanan.findMany({
    where: {
      aktif: true,
      ...(params.jenisTransportasi ? { jenis: params.jenisTransportasi } : {}),
      AND: [{ rute: { some: filterRute(asal) } }, { rute: { some: filterRute(tujuan) } }],
    },
    select: { id: true },
  });
  const rute = await ambilRute(prisma, layanan.map((l) => l.id));
  const segmen = new Map<number, { asalUrutan: number; tujuanUrutan: number }>();
  for (const [id, r] of rute) {
    const s = pilihSegmen(r.titik, asal, tujuan);
    if (s) segmen.set(id, s);
  }
  if (segmen.size === 0) return [];

  // 2. Kandidat: berangkat dalam [awal hari − durasi maksimum, akhir hari), lalu saring tanggal naik WIB (SPEC §3.5).
  const layananIds = [...segmen.keys()];
  const maks = await prisma.perjalanan.aggregate({ where: { layananId: { in: layananIds } }, _max: { durasiMenit: true } });
  const kandidat = await prisma.perjalanan.findMany({
    where: {
      layananId: { in: layananIds },
      waktuBerangkat: { gte: tambahMenit(awalHariWIB(tanggal), -(maks._max.durasiMenit ?? 0)), lt: awalHariWIB(tambahHari(tanggal, 1)) },
      ...(params.kelas ? { kelas: { equals: params.kelas, mode: "insensitive" as const } } : {}),
    },
    select: { id: true, layananId: true, kelas: true, waktuBerangkat: true, durasiMenit: true, hargaPenuh: true, sumberJadwal: true },
  });
  const lolos = kandidat
    .map((p) => {
      const r = rute.get(p.layananId)!;
      const s = segmen.get(p.layananId)!;
      const n = r.titik.length;
      return { p, r, s, n, waktuNaik: waktuDi(p, s.asalUrutan, n), waktuTurun: waktuDi(p, s.tujuanUrutan, n) };
    })
    .filter((x) => tanggalWIB(x.waktuNaik) === tanggal);

  // 3. Sisa kursi semua kandidat dalam satu panggilan (SPEC §3.1).
  const sisa = await hitungSisaKursi(
    prisma,
    lolos.map((x) => ({ perjalananId: x.p.id, ...x.s })),
  );

  const hasil = lolos.map((x, i): HasilCari => {
    const titikAsal = x.r.titik[x.s.asalUrutan - 1]!;
    const titikTujuan = x.r.titik[x.s.tujuanUrutan - 1]!;
    return {
      perjalananId: x.p.id,
      layanan: {
        id: x.r.layanan.id,
        nama: x.r.layanan.nama,
        jenis: x.r.layanan.jenis,
        operator: x.r.layanan.operator,
        asal: x.r.titik[0]!.nama,
        tujuan: x.r.titik.at(-1)!.nama,
      },
      kelas: x.p.kelas,
      asal: titikSegmen(titikAsal, x.waktuNaik, x.n),
      tujuan: titikSegmen(titikTujuan, x.waktuTurun, x.n),
      durasiMenit: menitAntara(x.waktuNaik, x.waktuTurun),
      hargaPerOrang: hitungHargaPerOrang({ hargaPenuh: x.p.hargaPenuh, ...x.s, jumlahTitik: x.n }),
      sisaKursi: sisa[i]!,
      sudahBerangkat: x.waktuNaik.getTime() <= now.getTime(),
      sumberJadwal: x.p.sumberJadwal,
    };
  });

  const kunci: Record<ParamCari["sort"], (h: HasilCari) => number> = {
    berangkat: (h) => Date.parse(h.asal.waktu),
    harga: (h) => h.hargaPerOrang,
    durasi: (h) => h.durasiMenit,
  };
  const arah = params.order === "asc" ? 1 : -1;
  return hasil.sort((a, b) => arah * (kunci[params.sort](a) - kunci[params.sort](b)) || Date.parse(a.asal.waktu) - Date.parse(b.asal.waktu) || a.perjalananId - b.perjalananId);
}

export type DetailPerjalanan = {
  perjalanan: { id: number; kelas: string; waktuBerangkat: string; waktuTiba: string; durasiMenit: number; kapasitas: number; hargaPenuh: number; sumberJadwal: SumberData };
  layanan: { id: number; nama: string; jenis: JenisTransportasi; operator: string; aktif: boolean };
  /** `geometriKeBerikutnya`: encoded polyline jalur ke titik berikutnya, null di titik terakhir/segmen tanpa geometri (SPEC §4.9). */
  rute: (TitikRuteLengkap & { waktu: string; perkiraan: boolean; geometriKeBerikutnya: string | null })[];
  segmen: { asal: TitikSegmen; tujuan: TitikSegmen; durasiMenit: number };
  hargaPerOrang: number;
  sisaKursi: number;
  sudahBerangkat: boolean;
};

export async function ambilDetailPerjalanan(id: number, asalTitikId?: number, tujuanTitikId?: number, now: Date = new Date()): Promise<DetailPerjalanan> {
  const p = await prisma.perjalanan.findUnique({ where: { id } });
  if (!p) throw errorTidakDitemukan("Perjalanan tidak ditemukan");
  // Geometri hanya untuk detail satu perjalanan; ambilRute (dipakai pencarian untuk banyak layanan) tidak memilihnya.
  const [ruteMap, geometri] = await Promise.all([
    ambilRute(prisma, [p.layananId]),
    prisma.ruteTitik.findMany({ where: { layananId: p.layananId }, select: { urutan: true, geometriKeBerikutnya: true } }),
  ]);
  const r = ruteMap.get(p.layananId)!;
  const geometriPerUrutan = new Map(geometri.map((g) => [g.urutan, g.geometriKeBerikutnya]));
  const { asal, tujuan } = validasiSegmen(r.titik, asalTitikId, tujuanTitikId, { asal: "asal", tujuan: "tujuan" });
  const n = r.titik.length;
  const [sisaKursi] = await hitungSisaKursi(prisma, [{ perjalananId: p.id, asalUrutan: asal.urutan, tujuanUrutan: tujuan.urutan }]);
  const waktuNaik = waktuDi(p, asal.urutan, n);
  const waktuTurun = waktuDi(p, tujuan.urutan, n);

  return {
    perjalanan: {
      id: p.id,
      kelas: p.kelas,
      waktuBerangkat: p.waktuBerangkat.toISOString(),
      waktuTiba: tambahMenit(p.waktuBerangkat, p.durasiMenit).toISOString(),
      durasiMenit: p.durasiMenit,
      kapasitas: p.kapasitas,
      hargaPenuh: p.hargaPenuh,
      sumberJadwal: p.sumberJadwal,
    },
    layanan: r.layanan,
    rute: r.titik.map((t) => ({
      urutan: t.urutan,
      titikId: t.titikId,
      nama: t.nama,
      jenis: t.jenis,
      kota: t.kota,
      wilayah: t.wilayah,
      lat: t.lat,
      lng: t.lng,
      waktu: waktuDi(p, t.urutan, n).toISOString(),
      perkiraan: t.urutan !== 1 && t.urutan !== n,
      bisaNaik: t.bisaNaik,
      bisaTurun: t.bisaTurun,
      geometriKeBerikutnya: t.urutan < n ? (geometriPerUrutan.get(t.urutan) ?? null) : null,
    })),
    segmen: { asal: titikSegmen(asal, waktuNaik, n), tujuan: titikSegmen(tujuan, waktuTurun, n), durasiMenit: menitAntara(waktuNaik, waktuTurun) },
    hargaPerOrang: hitungHargaPerOrang({ hargaPenuh: p.hargaPenuh, asalUrutan: asal.urutan, tujuanUrutan: tujuan.urutan, jumlahTitik: n }),
    sisaKursi: sisaKursi!,
    sudahBerangkat: waktuNaik.getTime() <= now.getTime(),
  };
}
