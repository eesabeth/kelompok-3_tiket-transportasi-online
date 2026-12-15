/**
 * Pencarian landmark lokal (SPEC §6, KEPUTUSAN #14): setiap kata kueri harus menjadi awalan salah satu kata
 * di nama, alias, kategori, kota (tanpa awalan "Kota"/"Kabupaten"), atau wilayah landmark.
 * Fungsi murni: dipakai GET /landmark/cari atas semua landmark (±90 baris).
 */
export type LandmarkCari = { nama: string; alias: string[]; kategori: string; kota: string; wilayah: string | null };

export const MAKS_HASIL_LANDMARK = 20;

/** Huruf kecil, tanpa diakritik; tanda baca (termasuk "-") menjadi spasi. */
export function normalisasiTeks(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const kataDari = (s: string): string[] => normalisasiTeks(s).split(" ").filter(Boolean);
const AWALAN_KOTA = new Set(["kota", "kabupaten", "kab", "dki"]);
const adaAwalan = (token: string, kata: string[]) => kata.some((k) => k.startsWith(token));

/**
 * Urutan: (0) kueri sama persis dengan nama atau alias, (1) semua kata cocok di nama/alias, (2) sisanya
 * (ada kata yang hanya cocok dengan kategori/kota/wilayah); lalu wilayah (null terakhir), lalu nama.
 */
export function cariLandmark<L extends LandmarkCari>(q: string, daftar: readonly L[], maks = MAKS_HASIL_LANDMARK): L[] {
  const kueri = normalisasiTeks(q);
  const token = kueri.split(" ").filter(Boolean);
  if (token.length === 0) return [];

  const cocok: { l: L; skor: number }[] = [];
  for (const l of daftar) {
    const namaAlias = [l.nama, ...l.alias];
    const kataNama = namaAlias.flatMap(kataDari);
    const kataLain = [...kataDari(l.kategori), ...kataDari(l.kota).filter((k) => !AWALAN_KOTA.has(k)), ...(l.wilayah ? kataDari(l.wilayah) : [])];
    if (!token.every((t) => adaAwalan(t, kataNama) || adaAwalan(t, kataLain))) continue;
    const skor = namaAlias.some((n) => normalisasiTeks(n) === kueri) ? 0 : token.every((t) => adaAwalan(t, kataNama)) ? 1 : 2;
    cocok.push({ l, skor });
  }
  cocok.sort(
    (a, b) =>
      a.skor - b.skor ||
      (a.l.wilayah === null ? 1 : 0) - (b.l.wilayah === null ? 1 : 0) ||
      (a.l.wilayah ?? "").localeCompare(b.l.wilayah ?? "", "id") ||
      a.l.nama.localeCompare(b.l.nama, "id"),
  );
  return cocok.slice(0, maks).map((x) => x.l);
}
