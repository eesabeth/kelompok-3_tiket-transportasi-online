import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { PesanForm } from "../auth/BingkaiAuth";
import { Field, atributField } from "../ui/Field";
import { GagalMuat } from "../ui/GagalMuat";
import { Ikon } from "../ui/Ikon";
import { Input } from "../ui/Input";
import { Kosong } from "../ui/Kosong";
import { Memuat } from "../ui/Memuat";
import { Paginasi } from "../ui/Paginasi";
import { Pilihan, type OpsiPilihan } from "../ui/Pilihan";
import { TautanTombol, Tombol } from "../ui/Tombol";
import { useJudulHalaman } from "../../lib/label";
import { useApi } from "../../lib/useApi";

export type Halaman<T> = { data: T[]; meta: { page: number; limit: number; total: number; totalPages: number } };
/** Filter pilihan; opsi pertama bernilai "" (semua). */
export type FilterDaftar = { nama: string; label: string; opsi: OpsiPilihan[] } | { nama: string; label: string; tipe: "date" };
export type Kolom<T> = { judul: string; isi: (baris: T) => ReactNode; kanan?: boolean; /** Kolom yang jadi tautan dan judul kartu di HP. */ utama?: boolean };

type Props<T> = {
  judul: string;
  keterangan: string;
  endpoint: string;
  tambah: { ke: string; teks: string };
  placeholderCari: string;
  filter: FilterDaftar[];
  kolom: Kolom<T>[];
  kunci: (baris: T) => string | number;
  tautan: (baris: T) => string;
  namaBenda: string;
};

const LIMIT = 20;

/**
 * Daftar master data admin: cari (berlaku saat dikirim), filter (langsung), halaman; semuanya di query string,
 * jadi back/forward dan tautan memulihkannya. Tabel mulai md, kartu di HP. Pesan dari form (hapus/simpan) lewat
 * state navigasi `{ pesan }`.
 */
export function DaftarAdmin<T>({ judul, keterangan, endpoint, tambah, placeholderCari, filter, kolom, kunci, tautan, namaBenda }: Props<T>) {
  useJudulHalaman(judul);
  const [sp, setSp] = useSearchParams();
  const { state } = useLocation() as { state: { pesan?: string } | null };
  const q = sp.get("q") ?? "";
  const [teks, setTeks] = useState(q);
  const [qTerakhir, setQTerakhir] = useState(q);
  if (q !== qTerakhir) {
    setQTerakhir(q);
    setTeks(q);
  }

  const ubah = (perubahan: Record<string, string | undefined>) => {
    const baru = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(perubahan)) {
      if (v) baru.set(k, v);
      else baru.delete(k);
    }
    if (!("page" in perubahan)) baru.delete("page");
    setSp(baru);
  };
  const kirimCari = (e: FormEvent) => {
    e.preventDefault();
    ubah({ q: teks.trim() || undefined });
  };

  const api = new URLSearchParams();
  for (const k of ["q", ...filter.map((f) => f.nama), "page"]) {
    const v = sp.get(k);
    if (v) api.set(k, v);
  }
  api.set("limit", String(LIMIT));
  const { data, memuat, error, muatUlang } = useApi<Halaman<T>>(`${endpoint}?${api}`, { pertahankanData: true });
  const adaFilter = !!q || filter.some((f) => sp.get(f.nama));
  const utama = kolom.find((k) => k.utama) ?? kolom[0];

  return (
    <>
      <section aria-labelledby="judul-daftar" className="border-b border-line bg-surface">
        <div className="wrap flex flex-col gap-4 py-6 sm:flex-row sm:items-end sm:justify-between lg:py-8">
          <div className="flex flex-col gap-1">
            <h1 id="judul-daftar" className="text-judul tracking-display text-ink">
              {judul}
            </h1>
            <p className="text-kecil text-muted">{keterangan}</p>
          </div>
          <TautanTombol to={tambah.ke} className="w-full sm:w-auto">
            {tambah.teks}
          </TautanTombol>
        </div>
      </section>

      <div className="wrap flex flex-col gap-6 py-6 lg:py-8">
        {state?.pesan && (
          <PesanForm nada="info">
            <span role="status">{state.pesan}</span>
          </PesanForm>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <form role="search" onSubmit={kirimCari} className="flex items-end gap-2 sm:col-span-2 lg:col-span-6">
            <Field label="Cari" nama="daftar-q" className="min-w-0 flex-1">
              <Input {...atributField("daftar-q")} type="search" placeholder={placeholderCari} value={teks} onChange={(e) => setTeks(e.target.value)} />
            </Field>
            <Tombol type="submit" varian="sekunder" aria-label={`Cari ${namaBenda}`}>
              <Ikon nama="cari" ukuran={18} />
              <span className="max-sm:sr-only">Cari</span>
            </Tombol>
          </form>
          {filter.map((f) => (
            <Field
              key={f.nama}
              label={f.label}
              nama={`daftar-${f.nama}`}
              error={error?.status === 400 ? error.errors?.[f.nama] : undefined}
              className="lg:col-span-3"
            >
              {"opsi" in f ? (
                <Pilihan
                  {...atributField(`daftar-${f.nama}`)}
                  opsi={f.opsi}
                  value={sp.get(f.nama) ?? ""}
                  onChange={(e) => ubah({ [f.nama]: e.target.value || undefined })}
                />
              ) : (
                <Input
                  {...atributField(`daftar-${f.nama}`)}
                  type="date"
                  value={sp.get(f.nama) ?? ""}
                  onChange={(e) => ubah({ [f.nama]: e.target.value || undefined })}
                />
              )}
            </Field>
          ))}
        </div>

        <div aria-busy={memuat} className="flex flex-col gap-4">
          {!data && memuat && <Memuat baris={6} label={`Memuat ${namaBenda}`} />}
          {error && (
            <GagalMuat
              error={error}
              judul={error.status === 400 ? "Filter tidak bisa diproses" : `Daftar ${namaBenda} belum bisa dimuat`}
              onCobaLagi={muatUlang}
            />
          )}
          {data && !error && data.data.length === 0 && (
            <Kosong
              judul={adaFilter ? `Tidak ada ${namaBenda} yang cocok` : `Belum ada ${namaBenda}`}
              pesan={adaFilter ? "Ubah kata kunci atau filter." : undefined}
              aksi={
                adaFilter ? (
                  <Tombol varian="sekunder" onClick={() => setSp(new URLSearchParams())}>
                    Hapus pencarian dan filter
                  </Tombol>
                ) : (
                  <TautanTombol to={tambah.ke}>{tambah.teks}</TautanTombol>
                )
              }
            />
          )}
          {data && !error && data.data.length > 0 && (
            <>
              <p className="angka text-kecil text-muted" aria-live="polite">
                {data.meta.total.toLocaleString("id-ID")} {namaBenda}
                {adaFilter ? " cocok" : ""}
                {memuat ? " · memperbarui…" : ""}
              </p>
              <div className={`transition-opacity duration-150 ${memuat ? "opacity-60" : ""}`}>
                <div className="hidden overflow-x-auto rounded-lg border border-line md:block">
                  <table className="w-full border-collapse text-left">
                    <thead className="bg-surface text-kecil text-muted">
                      <tr>
                        {kolom.map((k) => (
                          <th key={k.judul} scope="col" className={`px-4 py-3 font-medium ${k.kanan ? "text-right" : ""}`}>
                            {k.judul}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.data.map((b) => (
                        <tr key={kunci(b)} className="hover:bg-surface">
                          {kolom.map((k) => (
                            <td key={k.judul} className={`px-4 py-3 align-top ${k.kanan ? "angka text-right" : ""}`}>
                              {k === utama ? (
                                <Link to={tautan(b)} className="font-medium text-accent underline-offset-4 hover:underline">
                                  {k.isi(b)}
                                </Link>
                              ) : (
                                k.isi(b)
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="flex flex-col divide-y divide-line rounded-lg border border-line md:hidden">
                  {data.data.map((b) => (
                    <li key={kunci(b)}>
                      <Link to={tautan(b)} className="flex flex-col gap-1 px-4 py-3 hover:bg-surface">
                        <span className="font-medium text-accent">{utama.isi(b)}</span>
                        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-kecil">
                          {kolom
                            .filter((k) => k !== utama)
                            .map((k) => (
                              <div key={k.judul} className="contents">
                                <dt className="text-muted">{k.judul}</dt>
                                <dd className="min-w-0 text-ink">{k.isi(b)}</dd>
                              </div>
                            ))}
                        </dl>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <Paginasi page={data.meta.page} totalPages={data.meta.totalPages} onPindah={(p) => ubah({ page: p > 1 ? String(p) : undefined })} />
            </>
          )}
        </div>
      </div>
    </>
  );
}
