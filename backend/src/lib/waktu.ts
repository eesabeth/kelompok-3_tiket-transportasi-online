import { z } from "zod";

/** WIB = UTC+7 tanpa DST. Semua fungsi memakai offset tetap, tidak bergantung pada TZ proses. */
const OFFSET_MS = 7 * 60 * 60 * 1000;
const MENIT_MS = 60 * 1000;

function pecahTanggal(tanggal: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tanggal);
  if (!m) throw new Error(`Format tanggal tidak valid: ${tanggal}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function pecahJam(jam: string): [number, number] {
  const m = /^(\d{2}):(\d{2})$/.exec(jam);
  if (!m) throw new Error(`Format jam tidak valid: ${jam}`);
  return [Number(m[1]), Number(m[2])];
}

function duaDigit(n: number): string {
  return String(n).padStart(2, "0");
}

/** "2026-12-20", "05:30" → instan 2026-12-20 05:30 WIB. */
export function buatWaktuWIB(tanggal: string, jam: string): Date {
  const [y, mo, d] = pecahTanggal(tanggal);
  const [h, mi] = pecahJam(jam);
  return new Date(Date.UTC(y, mo - 1, d, h, mi) - OFFSET_MS);
}

/** Instan pukul 00:00 WIB pada tanggal itu. */
export function awalHariWIB(tanggal: string): Date {
  return buatWaktuWIB(tanggal, "00:00");
}

/** Instan → "YYYY-MM-DD" menurut WIB. */
export function tanggalWIB(d: Date): string {
  const w = new Date(d.getTime() + OFFSET_MS);
  return `${w.getUTCFullYear()}-${duaDigit(w.getUTCMonth() + 1)}-${duaDigit(w.getUTCDate())}`;
}

/** Instan → "HH:MM" menurut WIB. */
export function jamWIB(d: Date): string {
  const w = new Date(d.getTime() + OFFSET_MS);
  return `${duaDigit(w.getUTCHours())}:${duaDigit(w.getUTCMinutes())}`;
}

export function tambahMenit(d: Date, menit: number): Date {
  return new Date(d.getTime() + menit * MENIT_MS);
}

/** Tambah n hari kalender pada tanggal "YYYY-MM-DD". */
export function tambahHari(tanggal: string, n: number): string {
  const [y, mo, d] = pecahTanggal(tanggal);
  const t = new Date(Date.UTC(y, mo - 1, d + n));
  return `${t.getUTCFullYear()}-${duaDigit(t.getUTCMonth() + 1)}-${duaDigit(t.getUTCDate())}`;
}

function tanggalValid(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

/** String "YYYY-MM-DD" dengan tanggal kalender yang benar-benar ada. */
export const skemaTanggal = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
  .refine(tanggalValid, "Tanggal tidak valid");
