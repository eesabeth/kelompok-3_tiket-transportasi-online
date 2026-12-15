import { ApiError } from "./api";

/** Penjelasan tambahan untuk 409 dari aksi admin; pesan API tetap ditampilkan apa adanya di depannya. */
const SARAN: Record<string, string> = {
  KURSI_TIDAK_TERSEDIA: "Status tetap Menunggu verifikasi. Tolak dengan alasan karena kursinya sudah dipakai pemesanan lain.",
  STATUS_TIDAK_VALID: "Pemesanan ini sudah diproses (mungkin oleh admin lain di tab lain). Data terbaru sudah dimuat.",
  SUDAH_BERANGKAT: "Pembayaran tidak bisa diterima lagi; tolak dengan alasan.",
  MASIH_DIPAKAI: "Data ini masih dirujuk data lain, jadi tidak bisa dihapus.",
  PERJALANAN_DIPAKAI: "Perjalanan ini sudah punya pemesanan; hanya harga dan sumber jadwal yang boleh diubah.",
  LAYANAN_DIPAKAI: "Kembalikan bagian itu seperti semula; nama, nomor, status data, sumber, catatan, dan status aktif tetap bisa diubah.",
  LAYANAN_NONAKTIF: "Aktifkan layanannya dulu atau pilih layanan lain.",
};

export function pesanKonflik(e: unknown): string {
  if (!(e instanceof ApiError)) return "Terjadi kesalahan yang tidak terduga.";
  const saran = e.code ? SARAN[e.code] : undefined;
  return saran ? `${e.message}. ${saran}`.replace(/\.\. /, ". ") : e.message;
}
