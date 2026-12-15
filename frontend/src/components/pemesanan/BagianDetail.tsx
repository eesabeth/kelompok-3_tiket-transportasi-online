import type { ReactNode } from "react";
import { Link } from "react-router";
import { formatJam, formatTanggal, samarkanIdentitas } from "../../lib/format";
import { LABEL_JENIS_TITIK } from "../../lib/label";
import type { DetailPemesanan } from "../../lib/tipe";
import { RentangWaktu } from "../perjalanan/RentangWaktu";
import { Ikon } from "../ui/Ikon";
import { labelKursi } from "../../lib/kursi";

/** Bagian berjudul h2 di halaman detail pemesanan (penumpang dan admin). */
export function Bagian({ id, judul, children, className = "" }: { id: string; judul: string; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={`flex flex-col gap-4 ${className}`}>
      <h2 id={id} className="text-h2">
        {judul}
      </h2>
      {children}
    </section>
  );
}

/** Layanan, jam naik–turun segmen, titik-titik segmen (lipat), tautan ke rute dan peta. */
export function RingkasanPerjalanan({ data }: { data: DetailPemesanan }) {
  const p = data.pemesanan;
  const awal = data.ruteSegmen[0];
  const akhir = data.ruteSegmen[data.ruteSegmen.length - 1];
  const durasiMenit = Math.round((Date.parse(p.waktuTurun) - Date.parse(p.waktuNaik)) / 60_000);
  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="font-medium text-ink">{data.layanan.nama}</p>
        <p className="text-kecil text-muted">
          {data.perjalanan.kelas} · {formatTanggal(p.waktuNaik)}
          {data.perjalanan.sumberJadwal === "SIMULASI" ? " · jadwal simulasi" : ""}
        </p>
      </div>
      {awal && akhir && (
        <RentangWaktu
          asal={{ waktu: p.waktuNaik, nama: data.asal.nama, perkiraan: awal.perkiraan }}
          tujuan={{ waktu: p.waktuTurun, nama: data.tujuan.nama, perkiraan: akhir.perkiraan }}
          durasiMenit={durasiMenit}
        />
      )}
      <details className="group rounded-md border border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-kecil font-medium text-ink">
          {data.ruteSegmen.length} titik di segmen ini
          <Ikon nama="chevronBawah" ukuran={18} className="text-muted transition-transform duration-150 ease-ui group-open:rotate-180" />
        </summary>
        <ol className="flex flex-col border-t border-line px-4 py-2">
          {data.ruteSegmen.map((t) => (
            <li key={t.urutan} className="angka flex items-baseline gap-3 py-1.5 text-kecil">
              <span className="w-12 shrink-0 text-ink">{formatJam(t.waktu)}</span>
              <span className="min-w-0 flex-1 text-ink">
                {t.nama} <span className="text-muted">· {LABEL_JENIS_TITIK[t.jenis]}</span>
                {t.perkiraan && <span className="text-muted"> · perkiraan</span>}
              </span>
            </li>
          ))}
        </ol>
      </details>
      <Link
        to={`/perjalanan/${data.perjalanan.id}?asal=${data.asal.titikId}&tujuan=${data.tujuan.titikId}`}
        className="w-fit text-kecil font-medium text-accent underline-offset-4 hover:underline"
      >
        Lihat rute dan peta perjalanan
      </Link>
    </>
  );
}

/** Daftar penumpang dengan kursinya; penumpang melihat nomor identitas disamarkan, admin melihat lengkap untuk verifikasi. */
export function DaftarPenumpang({ penumpang, lengkap = false }: { penumpang: DetailPemesanan["penumpang"]; lengkap?: boolean }) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {penumpang.map((x, i) => (
        <li key={x.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
          <span className="flex flex-col">
            <span className="text-ink">
              <span className="angka text-muted">{i + 1}. </span>
              {x.nama}
            </span>
            <span className="angka text-kecil text-ink">{labelKursi(x.kodeKursi).teks}</span>
          </span>
          <span className="angka text-kecil text-muted">
            {lengkap ? x.nomorIdentitas : samarkanIdentitas(x.nomorIdentitas)}
            {lengkap && x.kodeTiket && <span className="text-ink"> · tiket {x.kodeTiket}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
