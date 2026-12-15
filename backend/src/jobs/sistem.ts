/**
 * Job sistem (SPEC §3.6): KEDALUWARSA (MENUNGGU_PEMBAYARAN, now > batasBayar) dan SELESAI (DIKONFIRMASI, now > waktuTurun).
 * Setiap pemesanan diproses sendiri-sendiri lewat ubahStatus (kondisi status lama); konflik 409 dilewati.
 * Dijadwalkan HANYA di src/server.ts; test memanggil jalankanJobSistem(now) langsung.
 */
import { prisma } from "../db.js";
import { ubahStatus, type Aksi } from "../domain/transisi.js";
import type { StatusPemesanan } from "../generated/prisma/enums.js";
import { AppError } from "../lib/errors.js";

async function proses(pemesananId: number, dari: StatusPemesanan, aksi: Aksi): Promise<boolean> {
  try {
    await prisma.$transaction((tx) => ubahStatus(tx, { pemesananId, dari, aksi, pelaku: "SISTEM", olehUserId: null }), { timeout: 10_000 });
    return true;
  } catch (e) {
    // Status sudah diubah proses lain (mis. penumpang membatalkan, job lain): lewati.
    if (e instanceof AppError && e.status === 409) return false;
    throw e;
  }
}

export async function jalankanJobSistem(now: Date = new Date()): Promise<{ kedaluwarsa: number; selesai: number }> {
  const [lewatBayar, lewatTurun] = await Promise.all([
    prisma.pemesanan.findMany({ where: { status: "MENUNGGU_PEMBAYARAN", batasBayar: { lt: now } }, select: { id: true }, orderBy: { id: "asc" } }),
    prisma.pemesanan.findMany({ where: { status: "DIKONFIRMASI", waktuTurun: { lt: now } }, select: { id: true }, orderBy: { id: "asc" } }),
  ]);
  let kedaluwarsa = 0;
  let selesai = 0;
  for (const { id } of lewatBayar) if (await proses(id, "MENUNGGU_PEMBAYARAN", "KEDALUWARSA")) kedaluwarsa++;
  for (const { id } of lewatTurun) if (await proses(id, "DIKONFIRMASI", "SELESAI")) selesai++;
  return { kedaluwarsa, selesai };
}
