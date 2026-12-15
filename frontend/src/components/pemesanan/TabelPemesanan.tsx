import { Link } from "react-router";
import { formatJam, formatRupiah, formatTanggal } from "../../lib/format";
import { LABEL_JENIS_TRANSPORTASI } from "../../lib/label";
import type { RingkasanPemesanan } from "../../lib/tipe";
import { Ikon } from "../ui/Ikon";
import { LencanaStatus } from "../ui/LencanaStatus";

type Props = { data: RingkasanPemesanan[]; tautan: (kode: string) => string; tampilkanPemesan?: boolean };

const Rute = ({ p }: { p: RingkasanPemesanan }) => (
  <>
    {p.asal.nama} <span aria-hidden="true">→</span>
    <span className="sr-only">ke</span> {p.tujuan.nama}
  </>
);

/** Daftar pemesanan: tabel mulai lg, kartu di bawahnya. Kode pemesanan adalah tautan ke detail. */
export function TabelPemesanan({ data, tautan, tampilkanPemesan = false }: Props) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-lg border border-line lg:block">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Daftar pemesanan</caption>
          <thead className="bg-surface text-kecil text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Kode
              </th>
              {tampilkanPemesan && (
                <th scope="col" className="px-4 py-3 font-medium">
                  Pemesan
                </th>
              )}
              <th scope="col" className="px-4 py-3 font-medium">
                Layanan dan rute
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Naik
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Penumpang
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Total
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.kode} className="border-t border-line align-top hover:bg-surface">
                <td className="px-4 py-4">
                  <Link to={tautan(p.kode)} className="angka font-medium text-accent underline-offset-4 hover:underline">
                    {p.kode}
                  </Link>
                </td>
                {tampilkanPemesan && <td className="px-4 py-4 text-ink">{p.pemesan.nama}</td>}
                <td className="px-4 py-4">
                  <span className="block font-medium text-ink">{p.layanan.nama}</span>
                  <span className="block text-kecil text-muted">
                    {LABEL_JENIS_TRANSPORTASI[p.layanan.jenis]} · <Rute p={p} />
                  </span>
                </td>
                <td className="angka px-4 py-4 whitespace-nowrap">
                  <span className="block text-ink">{formatTanggal(p.waktuNaik)}</span>
                  <span className="block text-kecil text-muted">{formatJam(p.waktuNaik)}</span>
                </td>
                <td className="angka px-4 py-4 text-right text-ink">{p.jumlahPenumpang}</td>
                <td className="angka px-4 py-4 text-right font-medium whitespace-nowrap text-ink">{formatRupiah(p.totalHarga)}</td>
                <td className="px-4 py-4">
                  <LencanaStatus status={p.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-3 lg:hidden">
        {data.map((p) => (
          <li key={p.kode}>
            <Link to={tautan(p.kode)} className="gerak-kartu group flex flex-col gap-3 rounded-lg border border-line bg-ground p-4 hover:border-line-strong">
              <span className="flex items-start justify-between gap-3">
                <span className="angka font-medium text-accent">{p.kode}</span>
                <LencanaStatus status={p.status} />
              </span>
              <span className="flex flex-col gap-1">
                <span className="font-medium text-ink">{p.layanan.nama}</span>
                <span className="text-kecil text-muted">
                  <Rute p={p} />
                </span>
                {tampilkanPemesan && <span className="text-kecil text-muted">Pemesan: {p.pemesan.nama}</span>}
              </span>
              <span className="angka flex items-end justify-between gap-3 border-t border-line pt-3 text-kecil">
                <span className="text-ink">
                  {formatTanggal(p.waktuNaik)} · {formatJam(p.waktuNaik)} · {p.jumlahPenumpang} orang
                </span>
                <span className="flex items-center gap-1 font-medium whitespace-nowrap text-ink">
                  {formatRupiah(p.totalHarga)}
                  <Ikon nama="panahKanan" ukuran={16} className="text-accent transition-transform duration-150 ease-ui group-hover:translate-x-[3px]" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
