import type { Role } from "./tipe";

/** Halaman tujuan setelah masuk/daftar: `kembali` kalau path internal yang aman, selain itu beranda per peran. */
export function tujuanSetelahMasuk(kembali: string | null, role: Role): string {
  const bawaan = role === "ADMIN" ? "/admin" : "/";
  if (!kembali || !kembali.startsWith("/") || kembali.startsWith("//") || kembali.startsWith("/\\")) return bawaan;
  if (/^\/(masuk|daftar)(\/|\?|#|$)/.test(kembali)) return bawaan;
  return kembali;
}

/** Tautan ke halaman masuk yang kembali ke `path` (path + query) setelah berhasil. */
export function pathMasuk(path: string): string {
  return `/masuk?kembali=${encodeURIComponent(path)}`;
}
