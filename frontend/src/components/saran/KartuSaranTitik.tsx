import { LABEL_JENIS_TITIK } from "../../lib/label";
import { formatJarakSaran } from "../../lib/tempat";
import type { TitikSaran } from "../../lib/tipe";
import { Ikon } from "../ui/Ikon";

type Props = {
  titik: TitikSaran;
  onPilih: () => void;
  /** sama dengan penanda di peta */
  nomor?: number;
  /** hover/fokus → rutenya disorot di peta (SPEC §7.1) */
  onSorot?: (aktif: boolean) => void;
  /** titik yang terakhir dijadikan tujuan */
  terpilih?: boolean;
};

/** Kartu titik rekomendasi; seluruh kartu adalah tombol yang mengisi tujuan pencarian. */
export function KartuSaranTitik({ titik, onPilih, nomor, onSorot, terpilih = false }: Props) {
  const jarak = formatJarakSaran(titik);
  return (
    <button
      type="button"
      onClick={onPilih}
      onMouseEnter={() => onSorot?.(true)}
      onMouseLeave={() => onSorot?.(false)}
      onFocus={() => onSorot?.(true)}
      onBlur={() => onSorot?.(false)}
      data-terpilih={terpilih || undefined}
      className="gerak-kartu group flex w-full items-start gap-4 rounded-lg border border-line bg-ground p-4 text-left hover:border-line-strong data-terpilih:border-accent sm:p-5"
    >
      {nomor !== undefined && (
        <span
          aria-hidden="true"
          className="angka flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-label font-medium text-on-accent"
        >
          {nomor}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-medium text-ink">{titik.nama}</span>
        <span className="text-kecil text-muted">
          {LABEL_JENIS_TITIK[titik.jenis]} · {titik.wilayah ?? titik.kota}
        </span>
        {titik.keterangan && <span className="text-kecil text-ink">{titik.keterangan}</span>}
        {jarak && (
          <span className="angka text-kecil font-medium text-ink">
            {jarak.utama} <span className="font-normal text-muted">{jarak.tambahan}</span>
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-1 self-center text-kecil font-medium text-accent">
        <span className="max-sm:sr-only">{terpilih ? "Jadi tujuan" : "Jadikan tujuan"}</span>
        <Ikon nama="panahKanan" ukuran={18} className="transition-transform duration-150 ease-ui group-hover:translate-x-[3px]" />
      </span>
    </button>
  );
}
