/** Bilangan acak deterministik untuk seed (KEPUTUSAN implementasi #4). */

/** Alfabet kode tanpa karakter mirip (0/O, 1/I). */
export const ALFABET_KODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** mulberry32 dengan seed dari hash FNV-1a tanggal "YYYY-MM-DD". Menghasilkan [0, 1). */
export function prngDariTanggal(tanggal: string): () => number {
  let h = 0x811c9dc5;
  for (const c of tanggal) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function stringAcak(acak: () => number, panjang: number, alfabet = ALFABET_KODE): string {
  let s = "";
  for (let i = 0; i < panjang; i++) s += alfabet[Math.floor(acak() * alfabet.length)];
  return s;
}

export function pilihAcak<T>(acak: () => number, daftar: readonly T[]): T {
  return daftar[Math.floor(acak() * daftar.length)]!;
}
