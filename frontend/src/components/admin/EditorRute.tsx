import { useEffect, useState } from "react";
import { LABEL_JENIS_TITIK } from "../../lib/label";
import type { JenisTitik, JenisTransportasi } from "../../lib/tipe";
import { useApi } from "../../lib/useApi";
import { Field, atributField } from "../ui/Field";
import { Ikon } from "../ui/Ikon";
import { Input } from "../ui/Input";
import type { Halaman } from "./DaftarAdmin";

export type TitikRute = { titikId: number; nama: string; keterangan?: string; bisaNaik: boolean; bisaTurun: boolean };
type HasilTitik = { id: number; nama: string; jenis: JenisTitik; kota: string; wilayah: string | null };

type Props = {
  nilai: TitikRute[];
  onUbah: (v: TitikRute[]) => void;
  jenisTransportasi: JenisTransportasi;
  /** Error dari API: `rute` (umum) dan `rute.<i>.titikId` (per baris). */
  errors?: Record<string, string>;
  dikunci?: boolean;
};

const KELAS_IKON = "grid size-11 place-items-center rounded-md text-muted hover:bg-surface hover:text-ink disabled:pointer-events-none disabled:opacity-30";

/**
 * Urutan titik layanan: cari dan tambah titik (kereta hanya stasiun, bus selain stasiun; §3.2), naik/turunkan urutan,
 * atur bisa naik/turun, hapus. Tiap baris punya id `layanan-rute.<i>.titikId` untuk fokus ke error per baris.
 */
export function EditorRute({ nilai, onUbah, jenisTransportasi, errors = {}, dikunci = false }: Props) {
  const [cari, setCari] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setQ(cari.trim()), 250);
    return () => window.clearTimeout(t);
  }, [cari]);
  const kereta = jenisTransportasi === "KERETA";
  const hasil = useApi<Halaman<HasilTitik>>(
    q.length >= 2 ? `/titik?${new URLSearchParams({ q, limit: "20", ...(kereta ? { jenis: "STASIUN" } : {}) })}` : null,
  );
  const cocok = (hasil.data?.data ?? []).filter((t) => (kereta ? t.jenis === "STASIUN" : t.jenis !== "STASIUN")).slice(0, 8);
  const sudah = new Set(nilai.map((r) => r.titikId));

  const ubahBaris = (i: number, perubahan: Partial<TitikRute>) => onUbah(nilai.map((r, j) => (j === i ? { ...r, ...perubahan } : r)));
  const pindah = (i: number, arah: -1 | 1) => {
    const baru = [...nilai];
    [baru[i], baru[i + arah]] = [baru[i + arah], baru[i]];
    onUbah(baru);
  };
  const tambah = (t: HasilTitik) => {
    onUbah([...nilai, { titikId: t.id, nama: t.nama, keterangan: `${LABEL_JENIS_TITIK[t.jenis]} · ${t.kota}`, bisaNaik: true, bisaTurun: true }]);
    setCari("");
    document.getElementById("rute-cari")?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      {errors.rute && (
        <p id="layanan-rute" tabIndex={-1} className="flex items-start gap-1.5 text-kecil text-bahaya">
          <Ikon nama="peringatan" ukuran={16} className="mt-0.5 shrink-0" />
          {errors.rute}
        </p>
      )}
      {nilai.length === 0 ? (
        <p className="rounded-md border border-dashed border-line-strong px-4 py-6 text-center text-kecil text-muted">
          Belum ada titik. Cari lalu tambahkan minimal 2 titik, berurutan dari asal.
        </p>
      ) : (
        <ol className="flex flex-col divide-y divide-line rounded-md border border-line">
          {nilai.map((r, i) => {
            const err = errors[`rute.${i}.titikId`];
            return (
              <li
                key={r.titikId}
                id={`layanan-rute.${i}.titikId`}
                tabIndex={-1}
                className={`flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center ${err ? "bg-bahaya-soft" : ""}`}
              >
                <div className="flex min-w-0 flex-1 items-baseline gap-3">
                  <span className="angka w-6 shrink-0 text-right text-kecil text-muted">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-ink">{r.nama}</span>
                    {r.keterangan && <span className="block truncate text-kecil text-muted">{r.keterangan}</span>}
                    {err && <span className="block text-kecil text-bahaya">{err}</span>}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 pl-9 sm:pl-0">
                  <label className="flex min-h-11 items-center gap-2 px-2 text-kecil text-ink">
                    <input
                      type="checkbox"
                      className="size-4 accent-accent"
                      checked={r.bisaNaik}
                      disabled={dikunci}
                      onChange={(e) => ubahBaris(i, { bisaNaik: e.target.checked })}
                    />
                    Naik
                  </label>
                  <label className="flex min-h-11 items-center gap-2 px-2 text-kecil text-ink">
                    <input
                      type="checkbox"
                      className="size-4 accent-accent"
                      checked={r.bisaTurun}
                      disabled={dikunci}
                      onChange={(e) => ubahBaris(i, { bisaTurun: e.target.checked })}
                    />
                    Turun
                  </label>
                  <span className="flex">
                    <button type="button" className={KELAS_IKON} aria-label={`Naikkan ${r.nama}`} disabled={dikunci || i === 0} onClick={() => pindah(i, -1)}>
                      <Ikon nama="chevronBawah" ukuran={18} className="rotate-180" />
                    </button>
                    <button
                      type="button"
                      className={KELAS_IKON}
                      aria-label={`Turunkan ${r.nama}`}
                      disabled={dikunci || i === nilai.length - 1}
                      onClick={() => pindah(i, 1)}
                    >
                      <Ikon nama="chevronBawah" ukuran={18} />
                    </button>
                    <button
                      type="button"
                      className={KELAS_IKON}
                      aria-label={`Hapus ${r.nama} dari rute`}
                      disabled={dikunci}
                      onClick={() => onUbah(nilai.filter((_, j) => j !== i))}
                    >
                      <Ikon nama="silang" ukuran={18} />
                    </button>
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {!dikunci && (
        <div className="flex flex-col gap-2">
          <Field label={kereta ? "Tambah stasiun" : "Tambah titik (terminal, agen, pool)"} nama="rute-cari">
            <Input
              {...atributField("rute-cari")}
              type="search"
              autoComplete="off"
              placeholder="Ketik minimal 2 huruf nama titik"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
            />
          </Field>
          {q.length >= 2 && (
            <div aria-live="polite" className="rounded-md border border-line">
              {hasil.memuat && !hasil.data && <p className="px-4 py-3 text-kecil text-muted">Mencari…</p>}
              {hasil.error && <p className="px-4 py-3 text-kecil text-bahaya">Pencarian gagal: {hasil.error.message}</p>}
              {hasil.data && cocok.length === 0 && (
                <p className="px-4 py-3 text-kecil text-muted">
                  Tidak ada {kereta ? "stasiun" : "titik bus"} bernama "{q}".
                </p>
              )}
              {cocok.length > 0 && (
                <ul className="flex flex-col divide-y divide-line">
                  {cocok.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        disabled={sudah.has(t.id)}
                        onClick={() => tambah(t)}
                        className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-surface disabled:cursor-not-allowed disabled:text-muted"
                      >
                        <span className="min-w-0">
                          <span className="block truncate">{t.nama}</span>
                          <span className="block truncate text-kecil text-muted">
                            {LABEL_JENIS_TITIK[t.jenis]} · {t.kota}
                          </span>
                        </span>
                        <span className="shrink-0 text-kecil font-medium text-accent">{sudah.has(t.id) ? "Sudah di rute" : "Tambah"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
