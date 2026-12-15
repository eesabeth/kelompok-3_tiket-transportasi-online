/** Jenis titik yang boleh dilewati tiap jenis layanan (SPEC §3.2): kereta hanya stasiun; bus semua kecuali stasiun. */
import type { JenisTitik, JenisTransportasi } from "../generated/prisma/enums.js";

export function titikCocok(jenisLayanan: JenisTransportasi, jenisTitik: JenisTitik): boolean {
  return jenisLayanan === "KERETA" ? jenisTitik === "STASIUN" : jenisTitik !== "STASIUN";
}

export const PESAN_TITIK_TIDAK_COCOK: Record<JenisTransportasi, string> = {
  KERETA: "Layanan kereta hanya boleh melewati stasiun",
  BUS: "Layanan bus tidak boleh melewati stasiun",
};
