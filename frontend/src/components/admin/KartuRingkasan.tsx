import type { ReactNode } from "react";
import { Link } from "react-router";

type Props = { label: string; nilai: ReactNode; keterangan?: ReactNode; tautan?: { ke: string; teks: string }; penting?: boolean };

/** Stat tile: label, angka besar, keterangan; tautan opsional ke daftar yang sudah tersaring. */
export function KartuRingkasan({ label, nilai, keterangan, tautan, penting = false }: Props) {
  return (
    <div className={`flex flex-col gap-2 rounded-lg border p-4 sm:p-5 ${penting ? "border-accent/40 bg-accent-soft" : "border-line bg-ground"}`}>
      <p className="text-kecil text-muted">{label}</p>
      <p className="angka text-judul leading-none font-medium tracking-display text-ink">{nilai}</p>
      {keterangan && <p className="text-kecil text-muted">{keterangan}</p>}
      {tautan && (
        <Link to={tautan.ke} className="mt-auto w-fit pt-1 text-kecil font-medium text-accent underline-offset-4 hover:underline">
          {tautan.teks}
        </Link>
      )}
    </div>
  );
}
