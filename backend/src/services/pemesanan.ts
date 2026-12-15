/** Pemesanan: buat, lihat, dan transisi status (SPEC §1.1, §3.1–§3.3, §5). */
import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { skemaJenisKelamin } from "../lib/skema.js";
import { z } from "zod";
import { BACKEND_DIR, konfigurasi } from "../config/env.js";
import { prisma, type Tx } from "../db.js";
import { hitungHargaPerOrang } from "../domain/harga.js";
import { buatKodePemesanan, buatKodeTiketAcak, cobaUlangJikaBentrok } from "../domain/kode.js";
import { daftarLabelKursi, kursiAdaDiDenah, labelKursi } from "../domain/denah.js";
import { STATUS_TERKONFIRMASI, ambilKursiTerpakai, kursiTerpakai } from "../domain/kursi.js";
import { kunciPerjalanan } from "../domain/kunci.js";
import { hitungBatasBayar, perkiraanWaktuTitik } from "../domain/perkiraan.js";
import { catatLogBuat, statusTujuan, ubahStatus } from "../domain/transisi.js";
import type { JenisTitik, JenisTransportasi, Role, StatusPemesanan, SumberData } from "../generated/prisma/enums.js";
import { errorDilarang, errorKonflik, errorTidakDitemukan, errorValidasi } from "../lib/errors.js";
import { validasi } from "../lib/validasi.js";
import type { Pengguna } from "../types/express.js";
import { TIPE_BUKTI } from "../middleware/upload.js";
import { ambilRute, validasiSegmen } from "./rute.js";

/** Status yang masih "memegang" nomor identitas di satu perjalanan (SPEC §3.2 butir 3). */
const STATUS_AKTIF: StatusPemesanan[] = ["MENUNGGU_PEMBAYARAN", "MENUNGGU_VERIFIKASI", "DIKONFIRMASI"];
const OPSI_TRANSAKSI = { timeout: 10_000 };

const skemaId = (pesan: string) => z.number({ error: pesan }).int({ error: pesan }).positive({ error: pesan });

const skemaPenumpang = z.object({
  jenisKelamin: skemaJenisKelamin.optional(),
  nama: z.string({ error: "Nama wajib diisi" }).trim().min(2, { error: "Nama minimal 2 karakter" }).max(100, { error: "Nama maksimal 100 karakter" }),
  nomorIdentitas: z
    .string({ error: "Nomor identitas wajib diisi" })
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6,20}$/, { error: "Nomor identitas 6–20 huruf/angka" }),
  /** Kode kursi di denah perjalanan, mis. "2-15C" (kereta) atau "7C" (bus); keberadaannya di denah dicek di transaksi. */
  kodeKursi: z
    .string({ error: "Kursi wajib dipilih" })
    .trim()
    .toUpperCase()
    .min(1, { error: "Kursi wajib dipilih" })
    .max(10, { error: "Kode kursi tidak valid" }),
});

export const skemaPemesanan = z.object({
  perjalananId: skemaId("Perjalanan tidak valid"),
  asalTitikId: skemaId("Titik naik tidak valid"),
  tujuanTitikId: skemaId("Titik turun tidak valid"),
  penumpang: z
    .array(skemaPenumpang, { error: "Daftar penumpang wajib diisi" })
    .min(1, { error: "Minimal 1 penumpang" })
    .max(4, { error: "Maksimal 4 penumpang per pemesanan" })
    .superRefine((daftar, ctx) => {
      const dilihat = new Set<string>();
      const kursiDilihat = new Set<string>();
      daftar.forEach((p, i) => {
        if (dilihat.has(p.nomorIdentitas)) {
          ctx.addIssue({ code: "custom", path: [i, "nomorIdentitas"], message: "Nomor identitas sama dengan penumpang lain di pemesanan ini", input: p.nomorIdentitas });
        }
        dilihat.add(p.nomorIdentitas);
        if (kursiDilihat.has(p.kodeKursi)) {
          ctx.addIssue({ code: "custom", path: [i, "kodeKursi"], message: `Kursi ${p.kodeKursi} sudah dipilih penumpang lain di pemesanan ini`, input: p.kodeKursi });
        }
        kursiDilihat.add(p.kodeKursi);
      });
    }),
});
export type InputPemesanan = z.infer<typeof skemaPemesanan>;

type TitikSegmenPemesanan = { urutan: number; titikId: number; nama: string; jenis: JenisTitik; kota: string; lat: number | null; lng: number | null; waktu: string; perkiraan: boolean };

export type DetailPemesanan = {
  pemesanan: {
    id: number;
    kode: string;
    status: StatusPemesanan;
    jumlahPenumpang: number;
    hargaPerOrang: number;
    totalHarga: number;
    waktuNaik: string;
    waktuTurun: string;
    batasBayar: string;
    buktiDiunggahPada: string | null;
    alasanPenolakan: string | null;
    createdAt: string;
    updatedAt: string;
  };
  pemesan: { id: number; nama: string; email: string };
  layanan: { id: number; nama: string; jenis: JenisTransportasi; operator: string };
  perjalanan: { id: number; kelas: string; waktuBerangkat: string; durasiMenit: number; sumberJadwal: SumberData };
  asal: { titikId: number; nama: string; urutan: number };
  tujuan: { titikId: number; nama: string; urutan: number };
  penumpang: { id: number; nama: string; nomorIdentitas: string; kodeKursi: string; kodeTiket: string | null }[];
  log: { dariStatus: StatusPemesanan | null; keStatus: StatusPemesanan; aksi: string; oleh: { id: number; nama: string; role: Role } | null; catatan: string | null; createdAt: string }[];
  ruteSegmen: TitikSegmenPemesanan[];
  adaBukti: boolean;
};

const iso = (d: Date) => d.toISOString();

/** Daftar kursi untuk pesan error: "2-15C" atau "2-15B, 2-15C". */

/**
 * Satu transaksi (SPEC §3.3): kunciPerjalanan → layanan aktif → validasi segmen → kursi ada di denah → waktu naik →
 * NIK aktif tumpang-tindih → sisa kursi (KURSI_TIDAK_CUKUP) → kursi terpakai (KURSI_TIDAK_TERSEDIA) →
 * Pemesanan + Penumpang[] (dengan kodeKursi) + LogStatus. Kode bentrok unik → seluruh transaksi diulang (maks. 5 kali).
 * `buatKode` bisa diganti test untuk memaksa bentrok.
 */
export async function buatPemesanan(
  input: InputPemesanan,
  pengguna: Pengguna,
  now: Date = new Date(),
  buatKode: () => string = () => buatKodePemesanan(),
): Promise<DetailPemesanan> {
  if (pengguna.role !== "PENUMPANG") throw errorDilarang("Hanya penumpang yang bisa membuat pemesanan");
  const kode = await cobaUlangJikaBentrok(() => prisma.$transaction(async (tx) => {
    await kunciPerjalanan(tx, input.perjalananId);
    const p = await tx.perjalanan.findUniqueOrThrow({ where: { id: input.perjalananId }, include: { layanan: { select: { aktif: true, jenis: true } } } });
    if (!p.layanan.aktif) throw errorKonflik("LAYANAN_NONAKTIF", "Layanan ini sudah tidak aktif dan tidak bisa dipesan");
    const rute = (await ambilRute(tx, [p.layananId])).get(p.layananId)!;
    const { asal, tujuan } = validasiSegmen(rute.titik, input.asalTitikId, input.tujuanTitikId, { asal: "asalTitikId", tujuan: "tujuanTitikId" });
    const diLuarDenah = Object.fromEntries(
      input.penumpang.flatMap((x, i) =>
        kursiAdaDiDenah(p.layanan.jenis, x.kodeKursi) ? [] : [[`penumpang.${i}.kodeKursi`, `Kursi ${x.kodeKursi} tidak ada di denah perjalanan ini`]],
      ),
    );
    if (Object.keys(diLuarDenah).length > 0) throw errorValidasi(diLuarDenah);
    const jumlahTitik = rute.titik.length;
    const waktu = (urutan: number) => perkiraanWaktuTitik({ waktuBerangkat: p.waktuBerangkat, durasiMenit: p.durasiMenit, urutan, jumlahTitik });
    const waktuNaik = waktu(asal.urutan);
    const waktuTurun = waktu(tujuan.urutan);
    if (now.getTime() >= waktuNaik.getTime()) throw errorKonflik("SUDAH_BERANGKAT", "Perjalanan sudah berangkat dari titik naik yang dipilih");

    const bentrok = await tx.penumpang.findFirst({
      where: {
        nomorIdentitas: { in: input.penumpang.map((x) => x.nomorIdentitas) },
        pemesanan: { perjalananId: p.id, status: { in: STATUS_AKTIF }, asalUrutan: { lt: tujuan.urutan }, tujuanUrutan: { gt: asal.urutan } },
      },
      select: { nomorIdentitas: true },
    });
    if (bentrok) {
      throw errorKonflik("NIK_GANDA", `Nomor identitas ${bentrok.nomorIdentitas} sudah ada di pemesanan aktif lain pada perjalanan dan segmen ini`);
    }

    const jumlah = input.penumpang.length;
    const [kursi] = await ambilKursiTerpakai(tx, [{ perjalananId: p.id, asalUrutan: asal.urutan, tujuanUrutan: tujuan.urutan }]);
    const sisa = kursi!.kapasitas - kursi!.terpakai.size;
    if (sisa < jumlah) throw errorKonflik("KURSI_TIDAK_CUKUP", `Sisa kursi di segmen ini ${Math.max(sisa, 0)}, tidak cukup untuk ${jumlah} penumpang`);
    const bentrokKursi = input.penumpang.flatMap((x, i) => (kursi!.terpakai.has(x.kodeKursi) ? [{ i, kode: x.kodeKursi }] : []));
    if (bentrokKursi.length > 0) {
      throw errorKonflik(
        "KURSI_TIDAK_TERSEDIA",
        `${daftarLabelKursi(bentrokKursi.map((b) => b.kode))} baru saja dipesan penumpang lain di segmen ini. Pilih kursi lain.`,
        Object.fromEntries(bentrokKursi.map((b) => [`penumpang.${b.i}.kodeKursi`, `${labelKursi(b.kode)} sudah tidak tersedia`])),
        bentrokKursi.map((b) => b.kode),
      );
    }

    const hargaPerOrang = hitungHargaPerOrang({ hargaPenuh: p.hargaPenuh, asalUrutan: asal.urutan, tujuanUrutan: tujuan.urutan, jumlahTitik });
    const dibuat = await tx.pemesanan.create({
      data: {
        kode: buatKode(),
        userId: pengguna.id,
        perjalananId: p.id,
        asalTitikId: asal.titikId,
        tujuanTitikId: tujuan.titikId,
        asalUrutan: asal.urutan,
        tujuanUrutan: tujuan.urutan,
        waktuNaik,
        waktuTurun,
        jumlahPenumpang: jumlah,
        hargaPerOrang,
        totalHarga: hargaPerOrang * jumlah,
        status: "MENUNGGU_PEMBAYARAN",
        batasBayar: hitungBatasBayar(now, waktuNaik, konfigurasi.batasBayarMenit),
        createdAt: now,
        penumpang: { create: input.penumpang.map((x) => ({ nama: x.nama, jenisKelamin: x.jenisKelamin, nomorIdentitas: x.nomorIdentitas, kodeKursi: x.kodeKursi })) },
      },
      select: { id: true, kode: true },
    });
    await catatLogBuat(tx, dibuat.id, pengguna.id);
    return dibuat.kode;
  }, OPSI_TRANSAKSI));
  return ambilPemesanan(kode, pengguna);
}

/** Baca pemesanan beserta data pemiliknya; penumpang yang bukan pemilik → 404 (SPEC §5). */
async function bacaMilik(db: Tx | typeof prisma, kode: string, pengguna: Pengguna) {
  const p = await db.pemesanan.findUnique({ where: { kode: kode.trim().toUpperCase() } });
  if (!p || (pengguna.role !== "ADMIN" && p.userId !== pengguna.id)) throw errorTidakDitemukan("Pemesanan tidak ditemukan");
  return p;
}

export async function ambilPemesanan(kode: string, pengguna: Pengguna): Promise<DetailPemesanan> {
  const dasar = await bacaMilik(prisma, kode, pengguna);
  const p = await prisma.pemesanan.findUniqueOrThrow({
    where: { id: dasar.id },
    include: {
      user: { select: { id: true, nama: true, email: true } },
      perjalanan: true,
      penumpang: { orderBy: { id: "asc" } },
      logStatus: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { olehUser: { select: { id: true, nama: true, role: true } } } },
    },
  });
  const rute = (await ambilRute(prisma, [p.perjalanan.layananId])).get(p.perjalanan.layananId)!;
  const jumlahTitik = rute.titik.length;
  const waktu = (urutan: number) =>
    urutan === p.asalUrutan
      ? p.waktuNaik
      : urutan === p.tujuanUrutan
        ? p.waktuTurun
        : perkiraanWaktuTitik({ waktuBerangkat: p.perjalanan.waktuBerangkat, durasiMenit: p.perjalanan.durasiMenit, urutan, jumlahTitik });
  const asal = rute.titik[p.asalUrutan - 1]!;
  const tujuan = rute.titik[p.tujuanUrutan - 1]!;

  return {
    pemesanan: {
      id: p.id,
      kode: p.kode,
      status: p.status,
      jumlahPenumpang: p.jumlahPenumpang,
      hargaPerOrang: p.hargaPerOrang,
      totalHarga: p.totalHarga,
      waktuNaik: iso(p.waktuNaik),
      waktuTurun: iso(p.waktuTurun),
      batasBayar: iso(p.batasBayar),
      buktiDiunggahPada: p.buktiDiunggahPada ? iso(p.buktiDiunggahPada) : null,
      alasanPenolakan: p.alasanPenolakan,
      createdAt: iso(p.createdAt),
      updatedAt: iso(p.updatedAt),
    },
    pemesan: p.user,
    layanan: { id: rute.layanan.id, nama: rute.layanan.nama, jenis: rute.layanan.jenis, operator: rute.layanan.operator },
    perjalanan: { id: p.perjalanan.id, kelas: p.perjalanan.kelas, waktuBerangkat: iso(p.perjalanan.waktuBerangkat), durasiMenit: p.perjalanan.durasiMenit, sumberJadwal: p.perjalanan.sumberJadwal },
    asal: { titikId: asal.titikId, nama: asal.nama, urutan: asal.urutan },
    tujuan: { titikId: tujuan.titikId, nama: tujuan.nama, urutan: tujuan.urutan },
    penumpang: p.penumpang.map((x) => ({ id: x.id, nama: x.nama, nomorIdentitas: x.nomorIdentitas, kodeKursi: x.kodeKursi, kodeTiket: x.kodeTiket })),
    log: p.logStatus.map((l) => ({ dariStatus: l.dariStatus, keStatus: l.keStatus, aksi: l.aksi, oleh: l.olehUser, catatan: l.catatan, createdAt: iso(l.createdAt) })),
    ruteSegmen: rute.titik
      .filter((t) => t.urutan >= p.asalUrutan && t.urutan <= p.tujuanUrutan)
      .map((t) => ({
        urutan: t.urutan,
        titikId: t.titikId,
        nama: t.nama,
        jenis: t.jenis,
        kota: t.kota,
        lat: t.lat,
        lng: t.lng,
        waktu: iso(waktu(t.urutan)),
        perkiraan: t.urutan !== 1 && t.urutan !== jumlahTitik,
      })),
    adaBukti: p.buktiBayarPath !== null,
  };
}

/**
 * MENUNGGU_PEMBAYARAN → MENUNGGU_VERIFIKASI dengan path bukti (SPEC §1.1, §3.3).
 * `now > batasBayar` → 409 BATAS_BAYAR_LEWAT. Kalau gagal karena sebab apa pun, file yang sudah disimpan multer dihapus.
 */
export async function unggahBukti(kode: string, pengguna: Pengguna, file: { path: string; mimetype: string }, now: Date = new Date()): Promise<DetailPemesanan> {
  // File hanya dihapus kalau pemeriksaan atau transaksi gagal (SPEC §5). Setelah commit, DB sudah merujuk file ini:
  // kegagalan membaca ulang tidak boleh menghapusnya.
  let kodeTersimpan: string;
  try {
    const p = await bacaMilik(prisma, kode, pengguna);
    if (p.status === "MENUNGGU_PEMBAYARAN" && now.getTime() > p.batasBayar.getTime()) {
      throw errorKonflik("BATAS_BAYAR_LEWAT", "Batas waktu pembayaran sudah lewat");
    }
    await prisma.$transaction(
      (tx) =>
        ubahStatus(tx, {
          pemesananId: p.id,
          dari: p.status,
          aksi: "UNGGAH_BUKTI",
          pelaku: pengguna.role,
          olehUserId: pengguna.id,
          data: { buktiBayarPath: file.path, buktiDiunggahPada: now },
        }),
      OPSI_TRANSAKSI,
    );
    kodeTersimpan = p.kode;
  } catch (e) {
    await rm(file.path, { force: true });
    throw e;
  }
  return ambilPemesanan(kodeTersimpan, pengguna);
}

/** File bukti untuk pemilik/admin; selain itu, atau belum ada bukti, → 404. */
export async function kirimBukti(kode: string, pengguna: Pengguna): Promise<{ path: string; mimetype: string }> {
  const p = await bacaMilik(prisma, kode, pengguna);
  // Path relatif (data lama) dibaca terhadap folder backend, bukan cwd.
  const path = p.buktiBayarPath ? resolve(BACKEND_DIR, p.buktiBayarPath) : null;
  if (!path || !existsSync(path)) throw errorTidakDitemukan("Bukti pembayaran belum diunggah");
  return { path, mimetype: TIPE_BUKTI[extname(path).toLowerCase()] ?? "application/octet-stream" };
}

/** Batalkan oleh pemilik (MENUNGGU_PEMBAYARAN atau DIKONFIRMASI). DIKONFIRMASI dengan `now ≥ waktuNaik` → 409 SUDAH_BERANGKAT. */
export async function batalkanPemesanan(kode: string, pengguna: Pengguna, now: Date = new Date()): Promise<DetailPemesanan> {
  const p = await bacaMilik(prisma, kode, pengguna);
  if (p.status === "DIKONFIRMASI" && now.getTime() >= p.waktuNaik.getTime()) {
    throw errorKonflik("SUDAH_BERANGKAT", "Pemesanan tidak bisa dibatalkan setelah berangkat");
  }
  await prisma.$transaction(
    (tx) => ubahStatus(tx, { pemesananId: p.id, dari: p.status, aksi: "BATALKAN", pelaku: pengguna.role, olehUserId: pengguna.id }),
    OPSI_TRANSAKSI,
  );
  return ambilPemesanan(p.kode, pengguna);
}

/** Cari pemesanan berdasarkan kode (admin): tidak ada → 404. */
async function cariKode(kode: string) {
  const p = await prisma.pemesanan.findUnique({ where: { kode: kode.trim().toUpperCase() } });
  if (!p) throw errorTidakDitemukan("Pemesanan tidak ditemukan");
  return p;
}

/**
 * Terima pembayaran dalam SATU transaksi interaktif (SPEC §3.3):
 * 1 kunciPerjalanan → 2 baca status → 3 SUDAH_BERANGKAT → 4 pengaman kursi (KURSI_TIDAK_TERSEDIA) → 5 ubah status →
 * 6 kodeTiket per penumpang → 7 LogStatus. Gagal di langkah mana pun → semua dibatalkan.
 * kodeTiket bentrok unik → seluruh transaksi diulang dari langkah 1 (maks. 5 kali).
 * `buatKodeTiket` bisa diganti test untuk memaksa kegagalan atau bentrok di langkah 6 (§8).
 */
export async function terimaPembayaran(a: {
  kode: string;
  adminId: number;
  now?: Date;
  buatKodeTiket?: (indeks: number) => string;
}): Promise<DetailPemesanan> {
  const now = a.now ?? new Date();
  const buatKodeTiket = a.buatKodeTiket ?? (() => buatKodeTiketAcak());
  const awal = await cariKode(a.kode);

  await cobaUlangJikaBentrok(() => prisma.$transaction(async (tx) => {
    await kunciPerjalanan(tx, awal.perjalananId);
    const p = await tx.pemesanan.findUniqueOrThrow({ where: { id: awal.id }, include: { penumpang: { orderBy: { id: "asc" } } } });
    statusTujuan(p.status, "TERIMA", "ADMIN");
    if (now.getTime() >= p.waktuNaik.getTime()) {
      throw errorKonflik("SUDAH_BERANGKAT", "Penumpang sudah lewat waktu naik; pembayaran tidak bisa diterima, tolak dengan alasan");
    }
    // Pengaman: kursi pemesanan ini tidak boleh dipakai pemesanan LAIN yang sudah terkonfirmasi di segmen tumpang-tindih.
    // Lewat API tidak pernah terjadi (kursi dipegang sejak dipesan); menjaga data tersimpan yang tidak konsisten.
    const [kursi] = await ambilKursiTerpakai(tx, [{ perjalananId: p.perjalananId, asalUrutan: p.asalUrutan, tujuanUrutan: p.tujuanUrutan }]);
    const terkonfirmasi = kursiTerpakai(
      kursi!.pemakaian.filter((x) => x.pemesananId !== p.id && STATUS_TERKONFIRMASI.includes(x.status)),
      p.asalUrutan,
      p.tujuanUrutan,
    );
    const bentrokKursi = p.penumpang.map((x) => x.kodeKursi).filter((k) => terkonfirmasi.has(k));
    if (bentrokKursi.length > 0) {
      throw errorKonflik(
        "KURSI_TIDAK_TERSEDIA",
        `${daftarLabelKursi(bentrokKursi)} sudah dipakai pemesanan lain yang terkonfirmasi di segmen ini; tolak pembayaran ini dengan alasan`,
        undefined,
        bentrokKursi,
      );
    }
    await ubahStatus(tx, {
      pemesananId: p.id,
      dari: p.status,
      aksi: "TERIMA",
      pelaku: "ADMIN",
      olehUserId: a.adminId,
      sebelumLog: async (t) => {
        for (const [i, penumpang] of p.penumpang.entries()) {
          await t.penumpang.update({ where: { id: penumpang.id }, data: { kodeTiket: buatKodeTiket(i) } });
        }
      },
    });
  }, OPSI_TRANSAKSI));
  return ambilPemesanan(awal.kode, { id: a.adminId, role: "ADMIN" });
}

export const skemaTolak = z.object({
  alasan: z.string({ error: "Alasan penolakan wajib diisi" }).trim().min(5, { error: "Alasan minimal 5 karakter" }).max(500, { error: "Alasan maksimal 500 karakter" }),
});

/** MENUNGGU_VERIFIKASI → DITOLAK dengan alasan (min. 5 karakter). */
export async function tolakPembayaran(a: { kode: string; adminId: number; alasan: string }): Promise<DetailPemesanan> {
  const { alasan } = validasi(skemaTolak, { alasan: a.alasan });
  const p = await cariKode(a.kode);
  await prisma.$transaction(
    (tx) => ubahStatus(tx, { pemesananId: p.id, dari: p.status, aksi: "TOLAK", pelaku: "ADMIN", olehUserId: a.adminId, data: { alasanPenolakan: alasan }, catatan: alasan }),
    OPSI_TRANSAKSI,
  );
  return ambilPemesanan(p.kode, { id: a.adminId, role: "ADMIN" });
}

/** DIKONFIRMASI → SELESAI oleh admin. `now ≤ waktuTurun` → 409 STATUS_TIDAK_VALID "Perjalanan belum selesai". */
export async function tandaiSelesai(a: { kode: string; adminId: number; now?: Date }): Promise<DetailPemesanan> {
  const now = a.now ?? new Date();
  const p = await cariKode(a.kode);
  if (p.status === "DIKONFIRMASI" && now.getTime() <= p.waktuTurun.getTime()) throw errorKonflik("STATUS_TIDAK_VALID", "Perjalanan belum selesai");
  await prisma.$transaction(
    (tx) => ubahStatus(tx, { pemesananId: p.id, dari: p.status, aksi: "SELESAI", pelaku: "ADMIN", olehUserId: a.adminId }),
    OPSI_TRANSAKSI,
  );
  return ambilPemesanan(p.kode, { id: a.adminId, role: "ADMIN" });
}
