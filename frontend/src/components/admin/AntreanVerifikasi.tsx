import { Link } from "react-router";
import { formatJam, formatRupiah, formatTanggal } from "../../lib/format";
import type { RingkasanPemesanan } from "../../lib/tipe";

/** 5 pemesanan MENUNGGU_VERIFIKASI yang paling lama menunggu (urutan dari API). */
export function AntreanVerifikasi({ jumlah, tertua, tautanSemua }: { jumlah: number; tertua: RingkasanPemesanan[]; tautanSemua: string }) {
  if (jumlah === 0)
    return <p className="rounded-md border border-line bg-surface px-4 py-6 text-center text-muted">Tidak ada pembayaran yang menunggu verifikasi.</p>;
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col divide-y divide-line rounded-md border border-line">
        {tertua.map((p, i) => (
          <li key={p.kode}>
            <Link to={`/admin/pemesanan/${p.kode}`} className="group flex items-start gap-3 px-4 py-3 hover:bg-surface">
              <span aria-hidden="true" className="angka mt-0.5 w-4 shrink-0 text-kecil text-muted">
                {i + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="angka font-medium text-accent group-hover:underline">{p.kode}</span>
                  <span className="angka text-kecil font-medium text-ink">{formatRupiah(p.totalHarga)}</span>
                </span>
                <span className="truncate text-kecil text-ink">
                  {p.pemesan.nama} · {p.layanan.nama}
                </span>
                <span className="angka text-kecil text-muted">
                  Naik {formatTanggal(p.waktuNaik)}, {formatJam(p.waktuNaik)} · {p.jumlahPenumpang} orang
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <Link to={tautanSemua} className="w-fit text-kecil font-medium text-accent underline-offset-4 hover:underline">
        Lihat semua {jumlah} yang menunggu verifikasi
      </Link>
    </div>
  );
}
