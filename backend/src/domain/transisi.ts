/**
 * Tabel transisi status pemesanan (SPEC §1.1, §3.2 butir 1).
 * SATU-SATUNYA tempat aturan perpindahan status; semua perubahan status lewat `ubahStatus`.
 */
import type { Tx } from "../db.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { Role, StatusPemesanan } from "../generated/prisma/enums.js";
import { errorKonflik } from "../lib/errors.js";

export type Aksi = "UNGGAH_BUKTI" | "BATALKAN" | "KEDALUWARSA" | "TERIMA" | "TOLAK" | "SELESAI";
export type Pelaku = Role | "SISTEM";

export const TRANSISI: Record<StatusPemesanan, Partial<Record<Aksi, { ke: StatusPemesanan; oleh: Pelaku[] }>>> = {
  MENUNGGU_PEMBAYARAN: {
    UNGGAH_BUKTI: { ke: "MENUNGGU_VERIFIKASI", oleh: ["PENUMPANG"] },
    BATALKAN: { ke: "DIBATALKAN", oleh: ["PENUMPANG"] },
    KEDALUWARSA: { ke: "KEDALUWARSA", oleh: ["SISTEM"] },
  },
  MENUNGGU_VERIFIKASI: {
    TERIMA: { ke: "DIKONFIRMASI", oleh: ["ADMIN"] },
    TOLAK: { ke: "DITOLAK", oleh: ["ADMIN"] },
  },
  DIKONFIRMASI: {
    BATALKAN: { ke: "DIBATALKAN", oleh: ["PENUMPANG"] },
    SELESAI: { ke: "SELESAI", oleh: ["SISTEM", "ADMIN"] },
  },
  SELESAI: {},
  DITOLAK: {},
  DIBATALKAN: {},
  KEDALUWARSA: {},
};

const LABEL_STATUS: Record<StatusPemesanan, string> = {
  MENUNGGU_PEMBAYARAN: "menunggu pembayaran",
  MENUNGGU_VERIFIKASI: "menunggu verifikasi",
  DIKONFIRMASI: "dikonfirmasi",
  SELESAI: "selesai",
  DITOLAK: "ditolak",
  DIBATALKAN: "dibatalkan",
  KEDALUWARSA: "kedaluwarsa",
};

/** Status tujuan, atau 409 STATUS_TIDAK_VALID kalau aksi tidak diizinkan dari status itu oleh pelaku itu. */
export function statusTujuan(dari: StatusPemesanan, aksi: Aksi, pelaku: Pelaku): StatusPemesanan {
  const aturan = TRANSISI[dari][aksi];
  if (!aturan || !aturan.oleh.includes(pelaku)) {
    throw errorKonflik("STATUS_TIDAK_VALID", `Tindakan ini tidak bisa dilakukan pada pemesanan yang ${LABEL_STATUS[dari]}`);
  }
  return aturan.ke;
}

/**
 * Ubah status dengan kondisi status lama (`updateMany where { id, status: dari }`), lalu tulis LogStatus.
 * `count !== 1` → 409 STATUS_TIDAK_VALID (status sudah diubah proses lain). `sebelumLog` dijalankan di antara
 * update status dan LogStatus, untuk langkah yang harus terjadi di tengah (kodeTiket pada Terima, SPEC §3.3).
 */
export async function ubahStatus(
  tx: Tx,
  a: {
    pemesananId: number;
    dari: StatusPemesanan;
    aksi: Aksi;
    pelaku: Pelaku;
    olehUserId: number | null;
    data?: Prisma.PemesananUpdateManyMutationInput;
    catatan?: string;
    sebelumLog?: (tx: Tx) => Promise<void>;
  },
): Promise<StatusPemesanan> {
  const ke = statusTujuan(a.dari, a.aksi, a.pelaku);
  const { count } = await tx.pemesanan.updateMany({ where: { id: a.pemesananId, status: a.dari }, data: { ...a.data, status: ke } });
  if (count !== 1) throw errorKonflik("STATUS_TIDAK_VALID", "Status pemesanan sudah berubah, muat ulang halaman");
  if (a.sebelumLog) await a.sebelumLog(tx);
  await tx.logStatus.create({
    data: { pemesananId: a.pemesananId, dariStatus: a.dari, keStatus: ke, aksi: a.aksi, olehUserId: a.olehUserId, catatan: a.catatan ?? null },
  });
  return ke;
}

/** Log pembuatan pemesanan: null → MENUNGGU_PEMBAYARAN, aksi "BUAT". */
export async function catatLogBuat(tx: Tx, pemesananId: number, olehUserId: number): Promise<void> {
  await tx.logStatus.create({ data: { pemesananId, dariStatus: null, keStatus: "MENUNGGU_PEMBAYARAN", aksi: "BUAT", olehUserId } });
}
