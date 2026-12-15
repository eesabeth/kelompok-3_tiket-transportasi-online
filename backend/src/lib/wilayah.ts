/**
 * Pemetaan `kota` → `wilayah` untuk pencarian per kota besar (SPEC §4.3, KEPUTUSAN #10 P2).
 * Dipakai oleh seed dan CRUD titik (wilayah diisi otomatis kalau tidak dikirim).
 */

/** Kota besar yang terminal/stasiunnya ada di daerah tetangga (SPEC §4.3, persis). */
export const WILAYAH_KHUSUS: Record<string, string[]> = {
  Jakarta: ["DKI Jakarta", "Kota Bekasi", "Kabupaten Bekasi", "Kota Tangerang"],
  Surabaya: ["Kota Surabaya", "Kabupaten Sidoarjo"],
  Bandung: ["Kota Bandung", "Kabupaten Bandung", "Kota Cimahi"],
  Yogyakarta: ["Kota Yogyakarta", "Kabupaten Sleman"],
  Solo: ["Kota Surakarta", "Kabupaten Sukoharjo"],
};

export const KOTA_BELUM_DIKETAHUI = "Belum diketahui";

const KOTA_KE_WILAYAH = new Map<string, string>(
  Object.entries(WILAYAH_KHUSUS).flatMap(([wilayah, daftar]) => daftar.map((kota) => [kota, wilayah] as const)),
);

export function wilayahDariKota(kota: string): string | null {
  const bersih = kota.trim();
  if (bersih === "" || bersih === KOTA_BELUM_DIKETAHUI) return null;
  const khusus = KOTA_KE_WILAYAH.get(bersih);
  if (khusus) return khusus;
  return bersih.replace(/^(Kota|Kabupaten)\s+/, "");
}
