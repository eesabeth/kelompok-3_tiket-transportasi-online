/** Perkiraan jam di titik tengah dan batas bayar (SPEC §3.2, §3.4). */
import { tambahMenit } from "../lib/waktu.js";

/** waktuBerangkat + durasi × (urutan − 1) / (jumlahTitik − 1), dibulatkan ke menit terdekat. */
export function perkiraanWaktuTitik(a: { waktuBerangkat: Date; durasiMenit: number; urutan: number; jumlahTitik: number }): Date {
  const menit = Math.round((a.durasiMenit * (a.urutan - 1)) / (a.jumlahTitik - 1));
  return tambahMenit(a.waktuBerangkat, menit);
}

/** min(createdAt + batasMenit, waktuNaik). */
export function hitungBatasBayar(createdAt: Date, waktuNaik: Date, batasMenit: number): Date {
  const batas = tambahMenit(createdAt, batasMenit);
  return batas.getTime() < waktuNaik.getTime() ? batas : waktuNaik;
}
