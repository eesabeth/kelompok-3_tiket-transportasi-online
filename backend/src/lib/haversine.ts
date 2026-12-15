/**
 * Jarak garis lurus (haversine) antar dua koordinat (KEPUTUSAN #9, SPEC §5–§6).
 */
export type Koordinat = { lat: number | null; lng: number | null };

const R_BUMI_KM = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

/** Jarak dalam km tanpa pembulatan; null kalau salah satu koordinat kosong. */
export function jarakKm(a: Koordinat, b: Koordinat): number | null {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return null;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_BUMI_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Jarak garis lurus untuk ditampilkan: km, dibulatkan 1 desimal; null kalau salah satu koordinat kosong. */
export function jarakGarisLurusKm(a: Koordinat, b: Koordinat): number | null {
  const d = jarakKm(a, b);
  return d == null ? null : Math.round(d * 10) / 10;
}
