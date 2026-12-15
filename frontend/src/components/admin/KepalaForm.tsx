import type { ReactNode } from "react";
import { TautanTombol } from "../ui/Tombol";

/** Pita judul halaman form admin: tautan kembali ke daftar, judul, keterangan, aksi kanan (mis. Hapus). */
export function KepalaForm({
  kembali,
  judul,
  keterangan,
  aksi,
}: {
  kembali: { ke: string; teks: string };
  judul: string;
  keterangan?: ReactNode;
  aksi?: ReactNode;
}) {
  return (
    <section aria-labelledby="judul-form" className="border-b border-line bg-surface">
      <div className="wrap flex flex-col gap-3 py-6 lg:py-8">
        <TautanTombol to={kembali.ke} varian="sekunder" className="w-fit">
          {kembali.teks}
        </TautanTombol>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 id="judul-form" className="text-judul tracking-display text-ink">
              {judul}
            </h1>
            {keterangan && <p className="text-kecil text-muted">{keterangan}</p>}
          </div>
          {aksi}
        </div>
      </div>
    </section>
  );
}
