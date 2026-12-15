/** Kode pemesanan dan kode tiket (Keputusan implementasi #4). Alfabet sama dengan seed. */
import { randomInt } from "node:crypto";
import { kodeErrorPrisma } from "../lib/errors.js";
import { stringAcak } from "../seed/acak.js";

const SKALA = 2 ** 32;
/** [0, 1) dari CSPRNG. */
const acakKripto = () => randomInt(0, SKALA) / SKALA;

/** `TKT-` + 6 karakter dari ALFABET_KODE. */
export function buatKodePemesanan(acak: () => number = acakKripto): string {
  return `TKT-${stringAcak(acak, 6)}`;
}

/** 10 karakter dari ALFABET_KODE. */
export function buatKodeTiketAcak(): string {
  return stringAcak(acakKripto, 10);
}

export const MAKS_PERCOBAAN_KODE = 5;

/**
 * Jalankan `kerja` (satu transaksi utuh yang menulis kode unik). Kalau gagal karena bentrok unik (P2002), ulangi
 * dengan kode baru, maksimal 5 percobaan. Di PostgreSQL error unik membatalkan transaksi, jadi yang diulang adalah
 * seluruh transaksinya. Pemanggil memastikan satu-satunya kolom unik yang ditulis adalah kode itu.
 * Tetap bentrok → Error biasa (500).
 */
export async function cobaUlangJikaBentrok<T>(kerja: () => Promise<T>, maks: number = MAKS_PERCOBAAN_KODE): Promise<T> {
  for (let percobaan = 1; ; percobaan++) {
    try {
      return await kerja();
    } catch (e) {
      if (kodeErrorPrisma(e) !== "P2002") throw e;
      if (percobaan >= maks) throw new Error(`Gagal membuat kode unik setelah ${maks} percobaan`, { cause: e });
    }
  }
}
