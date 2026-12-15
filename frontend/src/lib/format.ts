/** Satu-satunya helper format tanggal, jam, dan uang di frontend (SPEC §3.5, §7). Semua memakai WIB. */

const ZONA = "Asia/Jakarta";
const OFFSET_WIB_MS = 7 * 60 * 60 * 1000; // WIB tanpa DST

const fmtRibuan = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const fmtJam = new Intl.DateTimeFormat("id-ID", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const fmtJamDetik = new Intl.DateTimeFormat("id-ID", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const fmtTanggal = new Intl.DateTimeFormat("id-ID", { timeZone: ZONA, weekday: "short", day: "numeric", month: "short", year: "numeric" });

const keDate = (d: Date | string) => (typeof d === "string" ? new Date(d) : d);

/** `Rp910.000` */
export function formatRupiah(n: number): string {
  return `Rp${fmtRibuan.format(n)}`;
}

/** `06.10` */
export function formatJam(d: Date | string): string {
  return fmtJam.format(keDate(d));
}

/** `06.10.05` */
export function formatJamDetik(d: Date | string): string {
  return fmtJamDetik.format(keDate(d));
}

/** `Sab, 19 Des 2026` */
export function formatTanggal(d: Date | string): string {
  return fmtTanggal.format(keDate(d));
}

/** `10j 35m`, `45m`, `10j` */
export function formatDurasi(menit: number): string {
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  if (j === 0) return `${m}m`;
  return m === 0 ? `${j}j` : `${j}j ${m}m`;
}

/** Tanggal hari ini di WIB sebagai `YYYY-MM-DD`. */
export function hariIniWIB(now: Date = new Date()): string {
  return new Date(now.getTime() + OFFSET_WIB_MS).toISOString().slice(0, 10);
}

/** Tanggal `YYYY-MM-DD` + jam `HH:MM` (WIB) → ISO UTC. Tidak memakai `new Date("YYYY-MM-DD")`. */
export function gabungTanggalJamWIB(tanggal: string, jam: string): string {
  const [y, mo, d] = tanggal.split("-").map(Number);
  const [h, mi] = jam.split(":").map(Number);
  return new Date(Date.UTC(y!, mo! - 1, d!, h!, mi!) - OFFSET_WIB_MS).toISOString();
}

/** Tanggal WIB `YYYY-MM-DD` ditambah n hari (aritmetika kalender di UTC, aman tanpa DST). */
export function tambahHariTanggal(tanggal: string, n: number): string {
  const [y, mo, d] = tanggal.split("-").map(Number);
  return new Date(Date.UTC(y!, mo! - 1, d! + n)).toISOString().slice(0, 10);
}

/** `Sab, 19 Des 2026` dari tanggal kalender `YYYY-MM-DD` (dibaca sebagai siang WIB, jadi tidak bergeser hari). */
export function formatTanggalKalender(tanggal: string): string {
  return formatTanggal(gabungTanggalJamWIB(tanggal, "12:00"));
}

/** Selisih tanggal kalender WIB dari `a` ke `b` (untuk tanda "+1 hari" di jam tiba). */
export function selisihHariWIB(a: Date | string, b: Date | string): number {
  const hari = (d: Date | string) => Date.parse(`${hariIniWIB(keDate(d))}T00:00:00Z`);
  return Math.round((hari(b) - hari(a)) / 86_400_000);
}

/** 4.96 → "5,0 km" (satu desimal, koma Indonesia). */
export const formatKm = (km: number) => `${km.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;

/** Sembunyikan bagian tengah nomor identitas di layar: 3523221380663969 → "3523 •••• 3969". */
export const samarkanIdentitas = (n: string) => (n.length <= 8 ? n : `${n.slice(0, 4)} •••• ${n.slice(-4)}`);

/** `Sab, 19 Des 2026, 06.10 WIB` */
export const formatWaktuLengkap = (iso: string) => `${formatTanggal(iso)}, ${formatJam(iso)} WIB`;

/** Isian form (tanggal `YYYY-MM-DD`, jam `HH:mm`, keduanya WIB) → ISO dengan zona eksplisit, mis. `2026-12-19T06:10:00+07:00`. */
export const isoWIB = (tanggal: string, jam: string) => `${tanggal}T${jam}:00+07:00`;

/** ISO apa pun → tanggal dan jam WIB untuk mengisi input date/time. */
export function pisahWaktuWIB(iso: string): { tanggal: string; jam: string } {
  const wib = new Date(Date.parse(iso) + OFFSET_WIB_MS).toISOString();
  return { tanggal: wib.slice(0, 10), jam: wib.slice(11, 16) };
}
