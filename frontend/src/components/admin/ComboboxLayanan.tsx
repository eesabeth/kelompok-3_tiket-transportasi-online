import { useEffect, useId, useState } from "react";
import { useApi } from "../../lib/useApi";
import type { JenisTransportasi } from "../../lib/tipe";
import { Ikon } from "../ui/Ikon";
import { KELAS_KONTROL } from "../ui/Input";

export type OpsiLayanan = { id: number; nama: string; asal: string | null; tujuan: string | null };

type Props = {
  id: string;
  /** Layanan terpilih (id + nama untuk teks isian). */
  nilai: { id: number; nama: string } | null;
  onPilih: (l: OpsiLayanan) => void;
  jenisTransportasi?: JenisTransportasi;
  error?: string;
  describedBy?: string;
};

/** Combobox (pola ARIA 1.2): ketik → GET /layanan/opsi?q= (maks 20), panah atas/bawah, Enter memilih, Escape menutup. */
export function ComboboxLayanan({ id, nilai, onPilih, jenisTransportasi, error, describedBy }: Props) {
  const idList = useId();
  const [teks, setTeks] = useState(nilai?.nama ?? "");
  const [nilaiTerakhir, setNilaiTerakhir] = useState(nilai);
  if (nilai?.id !== nilaiTerakhir?.id) {
    setNilaiTerakhir(nilai);
    setTeks(nilai?.nama ?? "");
  }
  const [buka, setBuka] = useState(false);
  const [aktif, setAktif] = useState(-1);
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setQ(teks.trim()), 200);
    return () => window.clearTimeout(t);
  }, [teks]);
  const param = new URLSearchParams({ ...(q && q !== nilai?.nama ? { q } : {}), ...(jenisTransportasi ? { jenisTransportasi } : {}) });
  const hasil = useApi<OpsiLayanan[]>(buka ? `/layanan/opsi?${param}` : null);
  // Selama debounce atau memuat, hasil lama tidak boleh bisa dipilih (Enter cepat memilih layanan yang salah).
  const basi = teks.trim() !== q || hasil.memuat;
  const daftar = basi ? [] : (hasil.data ?? []);

  const pilih = (l: OpsiLayanan) => {
    onPilih(l);
    setTeks(l.nama);
    setBuka(false);
    setAktif(-1);
  };

  return (
    <div className="relative">
      <input
        id={id}
        name={id}
        role="combobox"
        aria-expanded={buka}
        aria-controls={idList}
        aria-autocomplete="list"
        aria-activedescendant={buka && aktif >= 0 ? `${idList}-${aktif}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        placeholder="Ketik nama layanan"
        className={`${KELAS_KONTROL} pr-11`}
        value={teks}
        onChange={(e) => {
          setTeks(e.target.value);
          setBuka(true);
          setAktif(-1);
        }}
        onFocus={() => setBuka(true)}
        onBlur={() => {
          setBuka(false);
          if (nilai) setTeks(nilai.nama);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setBuka(true);
            setAktif((a) => Math.min(a + 1, daftar.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setAktif((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && buka && aktif >= 0 && daftar[aktif]) {
            e.preventDefault();
            pilih(daftar[aktif]);
          } else if (e.key === "Escape") {
            setBuka(false);
          }
        }}
      />
      <Ikon nama="cari" ukuran={18} className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-muted" />
      {buka && (
        <ul
          id={idList}
          role="listbox"
          aria-label="Layanan"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-md border border-line bg-ground py-1 shadow-lg"
        >
          {basi && <li className="px-4 py-3 text-kecil text-muted">Mencari…</li>}
          {hasil.error && <li className="px-4 py-3 text-kecil text-bahaya">Gagal memuat layanan: {hasil.error.message}</li>}
          {!basi && !hasil.error && daftar.length === 0 && <li className="px-4 py-3 text-kecil text-muted">Tidak ada layanan bernama "{q}".</li>}
          {daftar.map((l, i) => (
            <li
              key={l.id}
              id={`${idList}-${i}`}
              role="option"
              aria-selected={l.id === nilai?.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pilih(l)}
              className={`flex cursor-pointer flex-col px-4 py-2 ${i === aktif ? "bg-accent-soft" : "hover:bg-surface"}`}
            >
              <span className="text-ink">{l.nama}</span>
              {l.asal && l.tujuan && (
                <span className="text-kecil text-muted">
                  {l.asal} → {l.tujuan}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
