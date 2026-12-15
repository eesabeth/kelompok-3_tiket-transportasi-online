import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ApiError, apiFetch } from "../../lib/api";
import type { PilihanTitik } from "../../lib/cari";
import { LABEL_JENIS_TITIK } from "../../lib/label";
import { formatJarakSaran, judulGrupTitikTempat, labelLandmark, pathSaranTitikLandmark, pesanTanpaTitikTempat } from "../../lib/tempat";
import type { HasilCariTitik, JenisTitik, JenisTransportasi, LandmarkCari, SaranTurun } from "../../lib/tipe";
import { Field, atributField } from "../ui/Field";
import { KELAS_KONTROL } from "../ui/Input";

type Opsi = { kunci: string; grup: string; utama: string; meta: string } & (
  | { jenis: "pilihan"; pilihan: PilihanTitik }
  /** langkah pertama tempat tujuan: memilihnya membuka titik turun tempat itu (SPEC §6) */
  | { jenis: "tempat"; landmark: LandmarkCari }
  | { jenis: "kembali" }
);

const MIN_HURUF = 2;
const JEDA_MS = 250;
/** Kolom yang memakai tempat (landmark lokal): grup, langkah kedua, dan arah saran titik (SPEC §6). */
type KolomTempat = "asal" | "tujuan";
const GRUP_TEMPAT: Record<KolomTempat, string> = { asal: "Tempat asal", tujuan: "Tempat tujuan" };

/** Titik rekomendasi tempat hanya yang cocok dengan jenis transportasi (stasiun untuk kereta). */
const cocokJenis = (jenis: JenisTitik, jt: JenisTransportasi) => (jt === "KERETA" ? jenis === "STASIUN" : jenis !== "STASIUN");

async function ambilOpsi(q: string, jt: JenisTransportasi, kolomTempat: KolomTempat | null, signal: AbortSignal): Promise<Opsi[]> {
  const param = new URLSearchParams({ q, jenisTransportasi: jt });
  const [titik, tempat] = await Promise.all([
    apiFetch<HasilCariTitik>(`/titik/cari?${param}`, { signal }),
    kolomTempat ? apiFetch<{ data: LandmarkCari[] }>(`/landmark/cari?${new URLSearchParams({ q })}`, { signal }) : Promise.resolve(null),
  ]);
  return [
    ...titik.wilayah.map((w): Opsi => ({
      jenis: "pilihan",
      kunci: `w-${w.nama}`,
      grup: "Wilayah",
      pilihan: { kriteria: `wilayah:${w.nama}`, label: w.nama },
      utama: w.nama,
      meta: w.contohKota.join(", "),
    })),
    ...titik.titik.map((t): Opsi => ({
      jenis: "pilihan",
      kunci: `t-${t.id}`,
      grup: "Titik",
      pilihan: { kriteria: `titik:${t.id}`, label: t.nama },
      utama: t.nama,
      meta: `${LABEL_JENIS_TITIK[t.jenis]} · ${t.kota}`,
    })),
    ...(tempat?.data ?? []).map((l): Opsi => ({ jenis: "tempat", kunci: `l-${l.id}`, grup: GRUP_TEMPAT[kolomTempat!], landmark: l, utama: l.nama, meta: labelLandmark(l) })),
  ];
}

/** Langkah kedua: titik turun tempat itu yang cocok dengan jenis transportasi, didahului opsi kembali. */
async function ambilOpsiTempat(l: LandmarkCari, kolom: KolomTempat, q: string, jt: JenisTransportasi, signal: AbortSignal): Promise<Opsi[]> {
  const saran = await apiFetch<SaranTurun>(pathSaranTitikLandmark(kolom, l.id), { signal });
  const grup = judulGrupTitikTempat(kolom, jt, l.nama);
  return [
    { jenis: "kembali", kunci: "kembali", grup, utama: `Kembali ke hasil “${q}”`, meta: "" },
    ...saran.titik
      .filter((t) => cocokJenis(t.jenis, jt))
      .map((t): Opsi => {
        const jarak = formatJarakSaran(t);
        return {
          jenis: "pilihan",
          kunci: `l-${l.id}-${t.titikId}`,
          grup,
          pilihan: { kriteria: `titik:${t.titikId}`, label: `${t.nama} · dekat ${l.nama}` },
          utama: t.nama,
          meta: [LABEL_JENIS_TITIK[t.jenis], jarak ? `${jarak.utama} ${jarak.tambahan.replace(/^· /, "")}` : null].filter(Boolean).join(" · "),
        };
      }),
  ];
}

type Props = {
  label: string;
  nama: string;
  jenisTransportasi: JenisTransportasi;
  nilai: PilihanTitik | null;
  /** null = teks diubah setelah memilih, jadi pilihan lama tidak berlaku lagi. */
  onPilih: (p: PilihanTitik | null) => void;
  /** cari juga tempat (landmark lokal), lalu saran titik naik (asal) atau turun (tujuan) */
  kolomTempat?: KolomTempat;
  error?: string;
  placeholder?: string;
};

export function AutocompleteTitik({ label, nama, jenisTransportasi, nilai, onPilih, kolomTempat, error, placeholder }: Props) {
  const [teks, setTeks] = useState(nilai?.label ?? "");
  const [terbuka, setTerbuka] = useState(false);
  const [aktif, setAktif] = useState(-1);
  const [opsi, setOpsi] = useState<Opsi[] | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [gagal, setGagal] = useState<string | null>(null);
  /** tempat tujuan yang sedang dibuka (langkah kedua); null = daftar hasil ketikan */
  const [tempat, setTempat] = useState<LandmarkCari | null>(null);
  const mengetik = useRef(false);
  const idDaftar = `${nama}-daftar`;
  const awalanId = useId();

  // Pilihan berubah dari luar (tukar asal/tujuan, ganti jenis transportasi): teks mengikuti.
  useEffect(() => {
    if (nilai) setTeks(nilai.label);
    else if (!mengetik.current) setTeks("");
  }, [nilai]);

  const q = teks.trim();
  useEffect(() => {
    if (!terbuka || !mengetik.current || q.length < MIN_HURUF) {
      setOpsi(null);
      setMemuat(false);
      setGagal(null);
      return;
    }
    const ac = new AbortController();
    setMemuat(true);
    const t = window.setTimeout(() => {
      (tempat && kolomTempat ? ambilOpsiTempat(tempat, kolomTempat, q, jenisTransportasi, ac.signal) : ambilOpsi(q, jenisTransportasi, kolomTempat ?? null, ac.signal)).then(
        (o) => {
          setOpsi(o);
          // Langkah kedua: sorot titik pertama, bukan opsi "Kembali".
          setAktif(o.length > 1 && o[0]?.jenis === "kembali" ? 1 : o.length > 0 ? 0 : -1);
          setGagal(null);
          setMemuat(false);
        },
        (e: unknown) => {
          if (ac.signal.aborted) return;
          setOpsi(null);
          setGagal(e instanceof ApiError ? e.message : "Saran belum bisa dimuat.");
          setMemuat(false);
        },
      );
    }, tempat ? 0 : JEDA_MS);
    return () => {
      window.clearTimeout(t);
      ac.abort();
    };
  }, [q, jenisTransportasi, kolomTempat, terbuka, tempat]);

  const pilih = (o: Opsi) => {
    if (o.jenis === "tempat" || o.jenis === "kembali") {
      setOpsi(null);
      setTempat(o.jenis === "tempat" ? o.landmark : null);
      return;
    }
    mengetik.current = false;
    setTempat(null);
    setTeks(o.pilihan.label);
    setTerbuka(false);
    setOpsi(null);
    onPilih(o.pilihan);
  };

  const daftarTampil = terbuka && mengetik.current && q.length >= MIN_HURUF;
  const idOpsi = (i: number) => `${awalanId}-opsi-${i}`;

  const tanganiTombol = (e: KeyboardEvent<HTMLInputElement>) => {
    const n = opsi?.length ?? 0;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setTerbuka(true);
      if (n > 0) setAktif((a) => (a + 1) % n);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (n > 0) setAktif((a) => (a <= 0 ? n - 1 : a - 1));
    } else if (e.key === "Enter") {
      if (daftarTampil && opsi && aktif >= 0 && opsi[aktif]) {
        e.preventDefault();
        pilih(opsi[aktif]);
      }
    } else if (e.key === "Escape") {
      if (tempat) {
        e.preventDefault();
        setOpsi(null);
        setTempat(null);
      } else if (terbuka) {
        e.preventDefault();
        setTerbuka(false);
      }
    }
  };

  const grupUrut = [...new Set((opsi ?? []).map((o) => o.grup))];
  const hanyaKembali = tempat !== null && opsi !== null && opsi.length === 1;

  return (
    <Field label={label} nama={nama} error={error}>
      <div className="relative">
        <input
          {...atributField(nama, error)}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-expanded={daftarTampil}
          aria-controls={idDaftar}
          aria-activedescendant={daftarTampil && aktif >= 0 && opsi?.[aktif] ? idOpsi(aktif) : undefined}
          placeholder={placeholder}
          className={KELAS_KONTROL}
          value={teks}
          onChange={(e) => {
            mengetik.current = true;
            setTeks(e.target.value);
            setTempat(null);
            setTerbuka(true);
            if (nilai) onPilih(null);
          }}
          onFocus={() => setTerbuka(true)}
          onBlur={() => {
            setTerbuka(false);
            setTempat(null);
            mengetik.current = false;
          }}
          onKeyDown={tanganiTombol}
        />
        {daftarTampil && (
          <div className="absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-md border border-line bg-ground py-2 shadow-angkat">
            {memuat && !opsi && <p className="px-4 py-3 text-kecil text-muted">Mencari…</p>}
            {gagal && <p className="px-4 py-3 text-kecil text-bahaya">{gagal}</p>}
            {opsi && opsi.length === 0 && <p className="px-4 py-3 text-kecil text-muted">Tidak ada kota, titik, atau tempat yang cocok dengan “{q}”.</p>}
            {hanyaKembali && (
              <p className="px-4 py-3 text-kecil text-muted">
                {pesanTanpaTitikTempat(kolomTempat ?? "tujuan", jenisTransportasi, tempat.nama)}
              </p>
            )}
            <ul id={idDaftar} role="listbox" aria-label={label}>
              {opsi &&
                grupUrut.map((g) => {
                  const isi = opsi.map((o, i) => ({ o, i })).filter(({ o }) => o.grup === g);
                  if (isi.length === 0) return null;
                  return (
                    <li key={g} role="presentation">
                      <p className="px-4 pt-2 pb-1 text-label font-medium text-muted" aria-hidden="true">
                        {g}
                      </p>
                      <ul role="group" aria-label={g}>
                        {isi.map(({ o, i }) => (
                          <li
                            key={o.kunci}
                            id={idOpsi(i)}
                            role="option"
                            aria-selected={i === aktif}
                            className={`flex min-h-11 cursor-pointer flex-col justify-center px-4 py-2 ${i === aktif ? "bg-accent-soft" : ""}`}
                            onMouseDown={(e) => e.preventDefault()}
                            onMouseEnter={() => setAktif(i)}
                            onClick={() => pilih(o)}
                          >
                            <span className={`text-isi ${o.jenis === "kembali" ? "font-medium text-accent" : "text-ink"}`}>{o.utama}</span>
                            {o.meta && <span className="text-kecil text-muted">{o.meta}</span>}
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
            </ul>
          </div>
        )}
      </div>
    </Field>
  );
}
