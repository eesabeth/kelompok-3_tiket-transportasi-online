import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import { FilterPemesanan } from "./FilterPemesanan";
import { TabelPemesanan } from "./TabelPemesanan";
import { GagalMuat } from "../ui/GagalMuat";
import { Kosong } from "../ui/Kosong";
import { Memuat } from "../ui/Memuat";
import { Paginasi } from "../ui/Paginasi";
import { Tombol } from "../ui/Tombol";
import { useJudulHalaman } from "../../lib/label";
import { adaFilter, bacaParam, keQueryApi, tulisParam, type ParamDaftar } from "../../lib/paramDaftar";
import type { Halaman, Opsi, RingkasanPemesanan } from "../../lib/tipe";
import { useApi } from "../../lib/useApi";

const PER_HALAMAN = 10;

type Props = {
  judul: string;
  tautan: (kode: string) => string;
  tampilkanPemesan?: boolean;
  /** Tombol di pita judul (mis. "Cari tiket" untuk penumpang, "Dashboard" untuk admin). */
  aksi: ReactNode;
  /** Isi keadaan kosong tanpa filter. */
  kosong: { judul: string; pesan: string; aksi?: ReactNode };
};

/**
 * Daftar pemesanan (penumpang /pemesanan, admin /admin/pemesanan): semua state (cari, filter, urutan, halaman)
 * ada di URL, jadi back/forward dan tautan memulihkannya. Satu endpoint GET /pemesanan untuk keduanya.
 */
export function HalamanDaftarPemesanan({ judul, tautan, tampilkanPemesan = false, aksi, kosong }: Props) {
  useJudulHalaman(judul);
  const [sp, setSp] = useSearchParams();
  const param = bacaParam(sp);
  const ubah = (p: ParamDaftar) => setSp(tulisParam(p));
  const daftar = useApi<Halaman<RingkasanPemesanan>>(`/pemesanan?${keQueryApi(param, PER_HALAMAN)}`, { pertahankanData: true });
  const opsi = useApi<Opsi>("/opsi");
  const hasil = daftar.data;
  const errorValidasi = daftar.error?.status === 400 ? daftar.error.errors : undefined;

  const pindahHalaman = (page: number) => {
    ubah({ ...param, page });
    document.getElementById("judul-pemesanan")?.scrollIntoView({ block: "start" });
  };

  return (
    <>
      <section aria-labelledby="judul-pemesanan" className="border-b border-line bg-surface">
        <div className="wrap flex flex-col gap-4 py-6 sm:flex-row sm:items-end sm:justify-between lg:py-8">
          <div className="flex flex-col gap-1">
            <h1 id="judul-pemesanan" className="scroll-mt-6 text-judul tracking-display text-ink">
              {judul}
            </h1>
            <p className="text-isi text-muted" aria-live="polite">
              {hasil && !daftar.error ? `${hasil.meta.total} pemesanan${adaFilter(param) ? " cocok dengan filter" : ""}` : " "}
            </p>
          </div>
          {aksi}
        </div>
      </section>

      <div className="wrap flex flex-col gap-6 py-6 lg:py-8">
        <FilterPemesanan nilai={param} opsi={opsi.data} onUbah={ubah} errors={errorValidasi} />

        <div className="flex flex-col gap-4" aria-busy={daftar.memuat}>
          {daftar.memuat && !hasil && <Memuat baris={4} label="Memuat pemesanan" />}
          {daftar.error && (
            <GagalMuat
              error={daftar.error}
              judul={daftar.error.status === 400 ? "Filter tidak bisa diproses" : "Pemesanan belum bisa dimuat"}
              onCobaLagi={daftar.muatUlang}
            />
          )}

          {hasil && !daftar.error && hasil.data.length === 0 && (
            <>
              {hasil.meta.total > 0 ? (
                <Kosong
                  judul="Halaman ini kosong"
                  pesan={`Hanya ada ${hasil.meta.totalPages} halaman.`}
                  aksi={
                    <Tombol varian="sekunder" onClick={() => ubah({ ...param, page: undefined })}>
                      Ke halaman 1
                    </Tombol>
                  }
                />
              ) : adaFilter(param) ? (
                <Kosong
                  judul="Tidak ada pemesanan yang cocok"
                  pesan="Ubah kata kunci atau filter, atau hapus semua filter."
                  aksi={
                    <Tombol varian="sekunder" onClick={() => ubah({ sort: param.sort, order: param.order })}>
                      Hapus semua filter
                    </Tombol>
                  }
                />
              ) : (
                <Kosong judul={kosong.judul} pesan={kosong.pesan} aksi={kosong.aksi} />
              )}
            </>
          )}

          {hasil && !daftar.error && hasil.data.length > 0 && (
            <div className={`flex flex-col gap-6 transition-opacity duration-150 ${daftar.memuat ? "opacity-60" : ""}`}>
              {daftar.memuat && (
                <p role="status" className="sr-only">
                  Memperbarui daftar…
                </p>
              )}
              <TabelPemesanan data={hasil.data} tautan={tautan} tampilkanPemesan={tampilkanPemesan} />
              <Paginasi page={hasil.meta.page} totalPages={hasil.meta.totalPages} onPindah={pindahHalaman} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
