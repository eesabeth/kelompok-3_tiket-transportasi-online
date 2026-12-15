/** Aturan harga segmen (SPEC §3.4). */

export function bulatkeRibuan(n: number): number {
  return Math.round(n / 1000) * 1000;
}

/** max(bulat(hargaPenuh × segmen / (jumlahTitik − 1)), bulat(hargaPenuh × 0,3)). */
export function hitungHargaPerOrang(a: { hargaPenuh: number; asalUrutan: number; tujuanUrutan: number; jumlahTitik: number }): number {
  const proporsional = bulatkeRibuan((a.hargaPenuh * (a.tujuanUrutan - a.asalUrutan)) / (a.jumlahTitik - 1));
  const minimum = bulatkeRibuan(a.hargaPenuh * 0.3);
  return Math.max(proporsional, minimum);
}
