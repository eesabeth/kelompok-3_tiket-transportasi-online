/**
 * Rute layanan dan pemilihan segmen (SPEC §5). Dipakai pencarian, detail perjalanan, dan pembuatan pemesanan.
 */
import { z } from "zod";
import type { Db } from "../db.js";
import type { JenisTitik, JenisTransportasi } from "../generated/prisma/enums.js";
import { errorValidasi } from "../lib/errors.js";

export type KriteriaTitik = { jenis: "titik"; id: number } | { jenis: "wilayah"; nama: string };

const PESAN_KRITERIA = "Format harus titik:<id> atau wilayah:<nama>";

/** "titik:<id>" | "wilayah:<nama>" → KriteriaTitik, atau null kalau formatnya lain. */
export function cobaParseKriteria(s: string): KriteriaTitik | null {
  const titik = /^titik:(\d+)$/.exec(s.trim());
  if (titik) {
    const id = Number(titik[1]);
    return Number.isSafeInteger(id) && id > 0 ? { jenis: "titik", id } : null;
  }
  const wilayah = /^wilayah:(.+)$/.exec(s.trim());
  if (wilayah && wilayah[1]!.trim()) return { jenis: "wilayah", nama: wilayah[1]!.trim() };
  return null;
}

export function parseKriteria(s: string, field: "asal" | "tujuan"): KriteriaTitik {
  const k = cobaParseKriteria(s);
  if (!k) throw errorValidasi({ [field]: PESAN_KRITERIA });
  return k;
}

/** Skema zod untuk parameter asal/tujuan pencarian. */
export const skemaKriteria = z.string({ error: "Wajib diisi" }).transform((s, ctx) => {
  const k = cobaParseKriteria(s);
  if (k) return k;
  ctx.issues.push({ code: "custom", message: PESAN_KRITERIA, input: s });
  return z.NEVER;
});

export type TitikRute = { urutan: number; titikId: number; kota: string; wilayah: string | null; bisaNaik: boolean; bisaTurun: boolean };

const samaTeks = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function cocok(t: TitikRute, k: KriteriaTitik): boolean {
  return k.jenis === "titik" ? t.titikId === k.id : t.wilayah !== null && samaTeks(t.wilayah, k.nama);
}

function kriteriaSama(a: KriteriaTitik, b: KriteriaTitik): boolean {
  if (a.jenis === "titik" && b.jenis === "titik") return a.id === b.id;
  if (a.jenis === "wilayah" && b.jenis === "wilayah") return samaTeks(a.nama, b.nama);
  return false;
}

/** Di antara titik yang memenuhi syarat, utamakan kota berawalan "Kota "/"DKI " (SPEC §5). */
function utamakanKota(daftar: TitikRute[]): TitikRute[] {
  const kota = daftar.filter((t) => t.kota.startsWith("Kota ") || t.kota.startsWith("DKI "));
  return kota.length > 0 ? kota : daftar;
}

/**
 * Asal = titik memenuhi syarat (cocok + bisaNaik) dengan urutan TERKECIL;
 * tujuan = titik memenuhi syarat (cocok + bisaTurun + setelah asal) dengan urutan TERBESAR.
 * Asal dan tujuan dengan kriteria yang sama → null.
 */
export function pilihSegmen(rute: TitikRute[], asal: KriteriaTitik, tujuan: KriteriaTitik): { asalUrutan: number; tujuanUrutan: number } | null {
  if (kriteriaSama(asal, tujuan)) return null;
  const kandidatAsal = utamakanKota(rute.filter((t) => t.bisaNaik && cocok(t, asal)));
  if (kandidatAsal.length === 0) return null;
  const asalUrutan = Math.min(...kandidatAsal.map((t) => t.urutan));
  const kandidatTujuan = utamakanKota(rute.filter((t) => t.bisaTurun && t.urutan > asalUrutan && cocok(t, tujuan)));
  if (kandidatTujuan.length === 0) return null;
  return { asalUrutan, tujuanUrutan: Math.max(...kandidatTujuan.map((t) => t.urutan)) };
}

export type TitikRuteLengkap = TitikRute & { nama: string; jenis: JenisTitik; lat: number | null; lng: number | null };
export type RuteLengkap = {
  layanan: { id: number; nama: string; jenis: JenisTransportasi; operator: string; aktif: boolean };
  titik: TitikRuteLengkap[];
};

/** Rute lengkap (terurut) untuk banyak layanan dalam satu query. */
export async function ambilRute(db: Db, layananIds: number[]): Promise<Map<number, RuteLengkap>> {
  if (layananIds.length === 0) return new Map();
  const layanan = await db.layanan.findMany({
    where: { id: { in: [...new Set(layananIds)] } },
    select: {
      id: true,
      nama: true,
      jenis: true,
      aktif: true,
      operator: { select: { nama: true } },
      rute: {
        orderBy: { urutan: "asc" },
        select: {
          urutan: true,
          bisaNaik: true,
          bisaTurun: true,
          titik: { select: { id: true, nama: true, jenis: true, kota: true, wilayah: true, lat: true, lng: true } },
        },
      },
    },
  });
  return new Map(
    layanan.map((l) => [
      l.id,
      {
        layanan: { id: l.id, nama: l.nama, jenis: l.jenis, operator: l.operator.nama, aktif: l.aktif },
        titik: l.rute.map((r) => ({
          urutan: r.urutan,
          titikId: r.titik.id,
          nama: r.titik.nama,
          jenis: r.titik.jenis,
          kota: r.titik.kota,
          wilayah: r.titik.wilayah,
          lat: r.titik.lat,
          lng: r.titik.lng,
          bisaNaik: r.bisaNaik,
          bisaTurun: r.bisaTurun,
        })),
      },
    ]),
  );
}

/**
 * Segmen dari titikId asal/tujuan pada satu rute. Kosong → default relasi penuh (titik naik pertama, titik turun terakhir).
 * Titik di luar rute, asal bukan bisaNaik, tujuan bukan bisaTurun, atau tujuan tidak setelah asal → 400 pada field yang disebut.
 */
export function validasiSegmen(
  rute: TitikRuteLengkap[],
  asalTitikId: number | undefined,
  tujuanTitikId: number | undefined,
  field: { asal: string; tujuan: string },
): { asal: TitikRuteLengkap; tujuan: TitikRuteLengkap } {
  const asal = asalTitikId === undefined ? rute.find((t) => t.bisaNaik) : rute.find((t) => t.titikId === asalTitikId);
  if (!asal) throw errorValidasi({ [field.asal]: "Titik naik tidak ada di rute perjalanan ini" });
  if (!asal.bisaNaik) throw errorValidasi({ [field.asal]: `Penumpang tidak bisa naik di ${asal.nama}` });
  const tujuan = tujuanTitikId === undefined ? rute.findLast((t) => t.bisaTurun) : rute.find((t) => t.titikId === tujuanTitikId);
  if (!tujuan) throw errorValidasi({ [field.tujuan]: "Titik turun tidak ada di rute perjalanan ini" });
  if (!tujuan.bisaTurun) throw errorValidasi({ [field.tujuan]: `Penumpang tidak bisa turun di ${tujuan.nama}` });
  if (tujuan.urutan <= asal.urutan) throw errorValidasi({ [field.tujuan]: "Titik turun harus setelah titik naik" });
  return { asal, tujuan };
}
