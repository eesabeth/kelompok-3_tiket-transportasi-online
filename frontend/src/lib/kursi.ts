/** Kursi di frontend (SPEC §7.2, KEPUTUSAN #13): label tampilan dan aturan memilih kursi berurutan per penumpang. */
import type { DenahKursi } from "./tipe";

/** "2-15C" → Gerbong 2 · Kursi 15C (kereta); "7C" → Kursi 7C (bus). */
export function labelKursi(kode: string): { gerbong: number | null; kursi: string; teks: string } {
  const m = /^(\d+)-(.+)$/.exec(kode);
  if (!m) return { gerbong: null, kursi: kode, teks: `Kursi ${kode}` };
  const gerbong = Number(m[1]);
  return { gerbong, kursi: m[2]!, teks: `Gerbong ${gerbong} · Kursi ${m[2]}` };
}

/** Penumpang berikutnya (memutar) setelah `dari` yang belum punya kursi; semua sudah punya → `dari`. */
function aktifBerikutnya(pilihan: (string | null)[], dari: number): number {
  for (let langkah = 1; langkah <= pilihan.length; langkah++) {
    const i = (dari + langkah) % pilihan.length;
    if (pilihan[i] === null) return i;
  }
  return dari;
}

/**
 * Klik/Enter pada kursi tersedia `kode` saat penumpang `aktif` sedang dipilihkan kursinya.
 * Kursi yang sudah dipilih penumpang mana pun → dilepas dan penumpang itu menjadi aktif.
 * Selain itu kursi diberikan ke penumpang aktif, lalu giliran pindah ke penumpang berikutnya yang belum punya kursi.
 */
export function pilihKursi(pilihan: (string | null)[], aktif: number, kode: string): { pilihan: (string | null)[]; aktif: number } {
  const pemilik = pilihan.indexOf(kode);
  if (pemilik >= 0) return { pilihan: pilihan.map((k, i) => (i === pemilik ? null : k)), aktif: pemilik };
  const baru = pilihan.map((k, i) => (i === aktif ? kode : k));
  return { pilihan: baru, aktif: aktifBerikutnya(baru, aktif) };
}

/** Lepas kursi pilihan yang kini terisi (atau tidak ada) di denah terbaru; `dilepas` untuk pemberitahuan. */
export function lepasKursiTerisi(pilihan: (string | null)[], d: DenahKursi): { pilihan: (string | null)[]; dilepas: string[] } {
  const tersedia = new Set(
    d.denah.bagian.flatMap((b) => b.baris.flatMap((r) => r.kursi.flatMap((k) => (k && k.status === "TERSEDIA" ? [k.kode] : [])))),
  );
  const dilepas = pilihan.filter((k): k is string => k !== null && !tersedia.has(k));
  return { pilihan: pilihan.map((k) => (k !== null && dilepas.includes(k) ? null : k)), dilepas };
}

/** Ubah jumlah penumpang: kursi penumpang yang dihapus ikut dilepas; penumpang baru belum punya kursi. */
export function aturJumlahKursi(pilihan: (string | null)[], jumlah: number): (string | null)[] {
  return Array.from({ length: jumlah }, (_, i) => pilihan[i] ?? null);
}

/** Jumlah kursi tersedia per bagian denah (untuk label pilihan gerbong). */
export function kursiPerGerbong(denah: DenahKursi["denah"]): number[] {
  return denah.bagian.map((b) => b.baris.reduce((n, r) => n + r.kursi.filter((k) => k?.status === "TERSEDIA").length, 0));
}

type BarisDenah = DenahKursi["denah"]["bagian"][number]["baris"][number];
export type ArahPanah = "kiri" | "kanan" | "atas" | "bawah";

/**
 * Kursi tujuan tombol panah (SPEC §7.2): kiri/kanan di baris yang sama (lorong tidak ada di data, jadi terlewati),
 * atas/bawah ke kolom yang sama di baris sebelah, atau kursi terdekat di baris itu kalau posisinya kosong. Di tepi: tetap.
 */
export function kursiTetangga(baris: BarisDenah[], kode: string, arah: ArahPanah): string {
  const r = baris.findIndex((b) => b.kursi.some((k) => k?.kode === kode));
  if (r < 0) return kode;
  const c = baris[r]!.kursi.findIndex((k) => k?.kode === kode);
  if (arah === "kiri" || arah === "kanan") {
    const langkah = arah === "kiri" ? -1 : 1;
    for (let j = c + langkah; j >= 0 && j < baris[r]!.kursi.length; j += langkah) {
      const k = baris[r]!.kursi[j];
      if (k) return k.kode;
    }
    return kode;
  }
  const tujuan = baris[r + (arah === "atas" ? -1 : 1)];
  if (!tujuan) return kode;
  let terbaik: { kode: string; jarak: number } | null = null;
  tujuan.kursi.forEach((k, j) => {
    if (k && (terbaik === null || Math.abs(j - c) < terbaik.jarak)) terbaik = { kode: k.kode, jarak: Math.abs(j - c) };
  });
  return (terbaik as { kode: string } | null)?.kode ?? kode;
}

/** Gerbong awal: gerbong kursi pilihan pertama, lalu gerbong pertama yang masih muat semua penumpang. */
export function gerbongAwal(d: DenahKursi, pilihan: (string | null)[]): number {
  const dipilih = pilihan.find((k) => k !== null);
  if (dipilih) {
    const i = d.denah.bagian.findIndex((b) => b.baris.some((r) => r.kursi.some((k) => k?.kode === dipilih)));
    if (i >= 0) return i;
  }
  const tersedia = kursiPerGerbong(d.denah);
  const muat = tersedia.findIndex((n) => n >= pilihan.length);
  return muat >= 0 ? muat : Math.max(0, tersedia.indexOf(Math.max(...tersedia)));
}
