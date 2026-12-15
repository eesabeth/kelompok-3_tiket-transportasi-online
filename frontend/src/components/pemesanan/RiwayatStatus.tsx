import { formatJam, formatTanggal } from "../../lib/format";
import type { LogStatus, StatusPemesanan } from "../../lib/tipe";

const KEJADIAN: Record<StatusPemesanan, string> = {
  MENUNGGU_PEMBAYARAN: "Pemesanan dibuat",
  MENUNGGU_VERIFIKASI: "Bukti bayar diunggah",
  DIKONFIRMASI: "Pembayaran diterima, e-tiket terbit",
  DITOLAK: "Pembayaran ditolak",
  DIBATALKAN: "Pemesanan dibatalkan",
  KEDALUWARSA: "Batas bayar lewat, pemesanan kedaluwarsa",
  SELESAI: "Perjalanan selesai",
};

const pelaku = (l: LogStatus) => (l.oleh ? (l.oleh.role === "ADMIN" ? `Admin (${l.oleh.nama})` : l.oleh.nama) : "Sistem");

/** Riwayat status (LogStatus), terlama di atas. */
export function RiwayatStatus({ log }: { log: LogStatus[] }) {
  return (
    <ol className="flex flex-col">
      {log.map((l, i) => {
        const terakhir = i === log.length - 1;
        return (
          <li key={`${l.createdAt}-${i}`} className="grid grid-cols-[16px_1fr] gap-3">
            <span aria-hidden="true" className="flex flex-col items-center">
              <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${terakhir ? "bg-accent" : "bg-line-strong"}`} />
              {!terakhir && <span className="w-px flex-1 bg-line" />}
            </span>
            <div className={`flex flex-col gap-0.5 ${terakhir ? "" : "pb-4"}`}>
              <p className={`text-isi ${terakhir ? "font-medium text-ink" : "text-ink"}`}>{KEJADIAN[l.keStatus]}</p>
              <p className="angka text-kecil text-muted">
                <time dateTime={l.createdAt}>
                  {formatTanggal(l.createdAt)} · {formatJam(l.createdAt)}
                </time>{" "}
                · {pelaku(l)}
              </p>
              {l.catatan && <p className="text-kecil text-ink">“{l.catatan}”</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
