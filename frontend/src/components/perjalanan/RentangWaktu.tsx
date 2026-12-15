import { formatDurasi, formatJam, selisihHariWIB } from "../../lib/format";

type Ujung = { waktu: string; nama: string; perkiraan: boolean };

function JamTitik({ ujung, rataKanan = false, tambahHari = 0 }: { ujung: Ujung; rataKanan?: boolean; tambahHari?: number }) {
  return (
    <div className={`flex min-w-0 flex-col ${rataKanan ? "items-end text-right" : ""}`}>
      <p className="flex items-baseline gap-1.5">
        <time dateTime={ujung.waktu} className="angka font-display text-jam text-ink">
          {formatJam(ujung.waktu)}
        </time>
        {tambahHari > 0 && (
          <span className="text-label font-medium text-muted" title={`Tiba ${tambahHari} hari setelah tanggal naik`}>
            +{tambahHari} hari
          </span>
        )}
      </p>
      <p className="max-w-full truncate text-kecil text-ink" title={ujung.nama}>
        {ujung.nama}
      </p>
      {ujung.perkiraan && <p className="text-label text-muted">perkiraan</p>}
    </div>
  );
}

/** Jam naik — durasi — jam turun, dipakai kartu hasil dan detail perjalanan. */
export function RentangWaktu({ asal, tujuan, durasiMenit }: { asal: Ujung; tujuan: Ujung; durasiMenit: number }) {
  return (
    <div className="flex items-start gap-3">
      <JamTitik ujung={asal} />
      <div className="flex flex-1 flex-col items-center gap-1 pt-2">
        <span className="angka text-kecil text-muted">
          <span className="sr-only">Durasi </span>
          {formatDurasi(durasiMenit)}
        </span>
        <span aria-hidden="true" className="relative h-px w-full bg-line-strong">
          <span className="absolute -top-[3px] left-0 size-[7px] rounded-full border border-line-strong bg-ground" />
          <span className="absolute -top-[3px] right-0 size-[7px] rounded-full bg-ink" />
        </span>
      </div>
      <JamTitik ujung={tujuan} rataKanan tambahHari={selisihHariWIB(asal.waktu, tujuan.waktu)} />
    </div>
  );
}
