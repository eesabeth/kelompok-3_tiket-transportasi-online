import { formatJam, formatRupiah } from "../../lib/format";
import type { HasilCari } from "../../lib/tipe";
import { RentangWaktu } from "../perjalanan/RentangWaktu";
import { Kartu } from "../ui/Kartu";
import { Lencana } from "../ui/LencanaStatus";
import { TautanTombol, kelasTombol } from "../ui/Tombol";

type Props = { hasil: HasilCari; jumlah: number; tautan: string };

const KURSI_SEDIKIT = 5;

/** Kartu hasil (SPEC §7, PLAN E4): layanan, kelas, jam naik/turun, durasi, harga, sisa kursi. */
export function KartuPerjalanan({ hasil, jumlah, tautan }: Props) {
  const { layanan, asal, tujuan } = hasil;
  const penuh = hasil.sisaKursi === 0;
  const kurang = !penuh && hasil.sisaKursi < jumlah;
  const alasanNonaktif = hasil.sudahBerangkat ? "Sudah berangkat" : penuh ? "Kursi penuh" : kurang ? `Kursi tidak cukup untuk ${jumlah} orang` : null;

  const lencanaKursi = hasil.sudahBerangkat ? (
    <Lencana nada="netral">Sudah berangkat</Lencana>
  ) : penuh ? (
    <Lencana nada="bahaya">Penuh</Lencana>
  ) : (
    <Lencana nada={kurang ? "bahaya" : hasil.sisaKursi <= KURSI_SEDIKIT ? "peringatan" : "netral"}>Sisa {hasil.sisaKursi} kursi</Lencana>
  );

  return (
    <Kartu className="p-4 sm:p-6">
      <article aria-labelledby={`perjalanan-${hasil.perjalananId}`} className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center lg:gap-6">
        <div className="flex min-w-0 items-start justify-between gap-3 lg:col-span-4 lg:flex-col lg:justify-start lg:gap-1">
          <div className="min-w-0">
            <h2 id={`perjalanan-${hasil.perjalananId}`} className="font-sans text-kartu font-medium text-ink">
              {layanan.nama}
            </h2>
            <p className="text-kecil text-ink">
              {layanan.operator} · {hasil.kelas}
            </p>
            <p className="text-kecil text-muted">
              Relasi {layanan.asal} – {layanan.tujuan}
              {hasil.sumberJadwal === "SIMULASI" ? " · jadwal simulasi" : ""}
            </p>
          </div>
          <div className="shrink-0 lg:mt-2">{lencanaKursi}</div>
        </div>

        <div className="lg:col-span-5">
          <RentangWaktu asal={asal} tujuan={tujuan} durasiMenit={hasil.durasiMenit} />
        </div>

        <div className="flex items-end justify-between gap-4 border-t border-line pt-4 lg:col-span-3 lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
          <div className="flex flex-col lg:items-end">
            <p className="angka text-h2 font-medium text-ink">
              {formatRupiah(hasil.hargaPerOrang)}
              <span className="text-kecil font-normal text-muted"> /orang</span>
            </p>
            {jumlah > 1 && (
              <p className="angka text-kecil text-muted">
                Total {formatRupiah(hasil.hargaPerOrang * jumlah)} untuk {jumlah} orang
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-1">
            {alasanNonaktif ? (
              <>
                <span role="link" aria-disabled="true" className={`${kelasTombol("primer")} px-5`}>
                  Pilih
                </span>
                <span className="text-label text-muted">{alasanNonaktif}</span>
              </>
            ) : (
              <TautanTombol to={tautan} panah className="px-5" aria-label={`Pilih ${layanan.nama} ${hasil.kelas}, berangkat ${formatJam(asal.waktu)}`}>
                Pilih
              </TautanTombol>
            )}
          </div>
        </div>
      </article>
    </Kartu>
  );
}
