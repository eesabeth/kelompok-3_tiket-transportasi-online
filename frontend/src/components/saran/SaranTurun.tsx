import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "react-router";
import type { PilihanTitik } from "../../lib/cari";
import {
  JEDA_KETIK_MS,
  MIN_HURUF_TEMPAT,
  bacaPilihanTempat,
  daerahLandmark,
  kelompokkanLandmark,
  keteranganUrutanSaran,
  labelLandmark,
  pathSaranTurun,
  tulisPilihanTempat,
  type PilihanTempat,
} from "../../lib/tempat";
import type { SaranTurun as HasilSaran, JawabanLokasi, JenisTitik, LandmarkCari, TitikSaran } from "../../lib/tipe";
import { useApi } from "../../lib/useApi";
import { PetaSaranTurun } from "../peta/PetaMalas";
import { ATRIBUSI_OSM_TEKS } from "../../lib/peta";
import { Field, atributField } from "../ui/Field";
import { GagalMuat } from "../ui/GagalMuat";
import { KELAS_KONTROL } from "../ui/Input";
import { Memuat } from "../ui/Memuat";
import { KartuSaranTitik } from "./KartuSaranTitik";

export type PilihanSaran = PilihanTitik & { jenisTitik: JenisTitik };

const CONTOH = ["ITS", "Malioboro", "taman surabaya", "museum"];
const GRUP_LAIN = "Tempat lain";

type Opsi = { kunci: string; grup: string; pilihan: PilihanTempat; utama: string; meta: string | null };

function susunOpsi(lokal: LandmarkCari[], lain: JawabanLokasi | null): Opsi[] {
  const opsiLokal = kelompokkanLandmark(lokal).flatMap((g) =>
    g.isi.map((l): Opsi => ({ kunci: `l-${l.id}`, grup: g.judul, pilihan: { jenis: "landmark", id: l.id }, utama: l.nama, meta: labelLandmark(l) })),
  );
  const opsiLain = (lain?.tersedia ? lain.data : []).map(
    (l, i): Opsi => ({
      kunci: `p-${i}-${l.lat},${l.lng}`,
      grup: GRUP_LAIN,
      pilihan: { jenis: "lokasi", lat: l.lat, lng: l.lng, nama: l.nama },
      utama: l.nama,
      meta: [l.kategori, l.daerah].filter(Boolean).join(" · ") || null,
    }),
  );
  return [...opsiLokal, ...opsiLain];
}

/**
 * "Mau ke daerah mana?" (SPEC §6, KEPUTUSAN #14): combobox dua langkah. Mengetik → daftar landmark lokal per wilayah
 * + "Tempat lain" dari Photon (lewat backend); memilih → `?landmark=` atau `?lat=&lng=&nama=` didorong ke riwayat,
 * lalu kartu titik turun + peta. Back kembali ke daftar untuk teks yang sama.
 */
export function SaranTurun({ onPilihTitik }: { onPilihTitik: (p: PilihanSaran) => void }) {
  const [params, setParams] = useSearchParams();
  const tempatUrl = params.get("tempat") ?? "";
  const pilihan = bacaPilihanTempat(params);
  const [teks, setTeks] = useState(tempatUrl);
  const [q, setQ] = useState(tempatUrl.trim());
  const [aktif, setAktif] = useState(-1);
  /** `?tempat=` terakhir yang ditulis komponen ini; nilai lain berarti URL berubah dari luar (back/forward, tautan). */
  const ditulis = useRef(tempatUrl);
  const awalanId = useId();
  const idDaftar = `${awalanId}-daftar`;
  const idOpsi = (i: number) => `${awalanId}-opsi-${i}`;

  useEffect(() => {
    if (tempatUrl === ditulis.current) return;
    ditulis.current = tempatUrl;
    setTeks(tempatUrl);
    setQ(tempatUrl.trim());
    setAktif(-1);
  }, [tempatUrl]);

  // Jeda ketik ≥ 300 ms: kueri daftar dan ?tempat= (replace) mengikuti teks.
  useEffect(() => {
    const t = teks.trim();
    if (t === q) return;
    const jeda = window.setTimeout(() => {
      setQ(t);
      setAktif(-1);
      if (t !== ditulis.current) {
        ditulis.current = t;
        setParams((p) => tulisPilihanTempat(p, t, null), { replace: true });
      }
    }, JEDA_KETIK_MS);
    return () => window.clearTimeout(jeda);
  }, [teks, q, setParams]);

  const daftarAktif = pilihan === null && q.length >= MIN_HURUF_TEMPAT;
  const kueri = new URLSearchParams({ q }).toString();
  const lokal = useApi<{ data: LandmarkCari[] }>(daftarAktif ? `/landmark/cari?${kueri}` : null);
  // Photon gagal → { tersedia: false }; error jaringan ke backend juga diabaikan: "Tempat lain" cukup tidak tampil.
  const lain = useApi<JawabanLokasi>(daftarAktif ? `/lokasi/cari?${kueri}` : null);
  const opsi = lokal.data ? susunOpsi(lokal.data.data, lain.data) : [];
  const aktifEfektif = aktif >= 0 && aktif < opsi.length ? aktif : opsi.length > 0 ? 0 : -1;
  const adaLain = opsi.some((o) => o.grup === GRUP_LAIN);
  const tidakCocok = lokal.data !== null && opsi.length === 0 && !lain.memuat;

  const panjang = teks.trim().length;
  const daftarTampil = pilihan === null && panjang >= MIN_HURUF_TEMPAT;
  const terlaluPendek = pilihan === null && panjang > 0 && panjang < MIN_HURUF_TEMPAT;

  useEffect(() => {
    if (aktifEfektif >= 0) document.getElementById(idOpsi(aktifEfektif))?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktifEfektif]);

  const ubahTeks = (nilai: string) => {
    setTeks(nilai);
    if (pilihan !== null) {
      // Mengubah teks membatalkan pilihan: kembali ke daftar (tanpa entri riwayat baru).
      const t = nilai.trim();
      ditulis.current = t;
      setParams((p) => tulisPilihanTempat(p, t, null), { replace: true });
    }
  };

  const pilih = (o: Opsi) => {
    const t = teks.trim();
    // Entri riwayat sekarang = daftar untuk teks ini, supaya back kembali ke daftar yang sama.
    if (t !== tempatUrl || pilihan !== null) setParams(tulisPilihanTempat(params, t, null), { replace: true });
    ditulis.current = t;
    setQ(t);
    setParams(tulisPilihanTempat(params, t, o.pilihan));
  };

  const kembaliKeDaftar = () => {
    ditulis.current = tempatUrl;
    setParams((p) => tulisPilihanTempat(p, tempatUrl, null));
  };

  const tanganiTombol = (e: KeyboardEvent<HTMLInputElement>) => {
    const n = opsi.length;
    if (e.key === "ArrowDown" && daftarTampil && n > 0) {
      e.preventDefault();
      setAktif((aktifEfektif + 1) % n);
    } else if (e.key === "ArrowUp" && daftarTampil && n > 0) {
      e.preventDefault();
      setAktif(aktifEfektif <= 0 ? n - 1 : aktifEfektif - 1);
    } else if (e.key === "Enter" && daftarTampil && opsi[aktifEfektif]) {
      e.preventDefault();
      pilih(opsi[aktifEfektif]);
    } else if (e.key === "Escape" && teks !== "") {
      e.preventDefault();
      ubahTeks("");
    }
  };

  const grupUrut = [...new Set(opsi.map((o) => o.grup))];

  return (
    <section aria-labelledby="judul-saran" className="border-t border-line bg-ground">
      <div className="wrap flex flex-col gap-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-3 lg:col-span-5">
            <h2 id="judul-saran" className="text-h2 tracking-display">
              Mau ke daerah mana?
            </h2>
            <p className="max-w-[52ch] text-muted">
              Ketik kampus, tempat wisata, kategori, atau nama kota, lalu pilih tempatnya. Lintas menyarankan stasiun dan terminal terdekat untuk
              turun dan mengisinya ke pencarian.
            </p>
          </div>
          <div className="flex flex-col gap-3 lg:col-span-6 lg:col-start-7">
            <Field label="Tempat tujuan" nama="saran-q" bantuan={terlaluPendek ? "Ketik minimal 2 huruf." : undefined}>
              <input
                {...atributField("saran-q", undefined, terlaluPendek ? "Ketik minimal 2 huruf." : undefined)}
                type="search"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={daftarTampil}
                aria-controls={idDaftar}
                aria-activedescendant={daftarTampil && aktifEfektif >= 0 ? idOpsi(aktifEfektif) : undefined}
                placeholder="Contoh: ITS, Malioboro, taman surabaya"
                autoComplete="off"
                spellCheck={false}
                className={KELAS_KONTROL}
                value={teks}
                onChange={(e) => ubahTeks(e.target.value)}
                onKeyDown={tanganiTombol}
              />
            </Field>
            {!daftarTampil && pilihan === null && (
              <p className="flex flex-wrap items-center gap-2 text-kecil text-muted">
                Coba:
                {CONTOH.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      ditulis.current = c;
                      setTeks(c);
                      setQ(c);
                      setAktif(-1);
                      setParams((p) => tulisPilihanTempat(p, c, null), { replace: true });
                    }}
                    className="inline-flex min-h-9 items-center rounded-full border border-line-strong px-3 text-kecil font-medium text-ink hover:border-ink hover:bg-surface"
                  >
                    {c}
                  </button>
                ))}
              </p>
            )}

            {daftarTampil && (
              <div aria-busy={lokal.memuat} className="rounded-md border border-line bg-ground py-2">
                {lokal.error ? (
                  <div className="px-4 py-2">
                    <GagalMuat error={lokal.error} judul="Daftar tempat belum bisa dimuat" onCobaLagi={lokal.muatUlang} />
                  </div>
                ) : !lokal.data || (opsi.length === 0 && lain.memuat) ? (
                  <p className="px-4 py-3 text-kecil text-muted">Mencari tempat…</p>
                ) : tidakCocok ? (
                  <div className="flex flex-col gap-1 px-4 py-3">
                    <p className="text-isi text-ink">Tidak ada tempat yang cocok dengan “{q}”.</p>
                    <p className="text-kecil text-muted">Coba ketik nama kota (mis. Surabaya) atau kategori (mis. taman, kampus, museum).</p>
                  </div>
                ) : null}
                <ul id={idDaftar} role="listbox" aria-label="Pilihan tempat tujuan" className="max-h-[26rem] overflow-y-auto">
                  {grupUrut.map((g) => (
                    <li key={g} role="presentation">
                      <p className="px-4 pt-2 pb-1 text-label font-medium text-muted" aria-hidden="true">
                        {g}
                      </p>
                      <ul role="group" aria-label={g}>
                        {opsi.map((o, i) =>
                          o.grup !== g ? null : (
                            <li
                              key={o.kunci}
                              id={idOpsi(i)}
                              role="option"
                              aria-selected={i === aktifEfektif}
                              className={`flex min-h-11 cursor-pointer flex-col justify-center px-4 py-2 ${i === aktifEfektif ? "bg-accent-soft" : "hover:bg-surface"}`}
                              onMouseDown={(e) => e.preventDefault()}
                              onMouseEnter={() => setAktif(i)}
                              onClick={() => pilih(o)}
                            >
                              <span className="text-isi text-ink">{o.utama}</span>
                              {o.meta && <span className="text-kecil text-muted">{o.meta}</span>}
                            </li>
                          ),
                        )}
                      </ul>
                    </li>
                  ))}
                </ul>
                {adaLain && (
                  <p className="px-4 pt-1 pb-1 text-label text-muted">
                    Tempat lain dari Photon, data{" "}
                    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="tautan">
                      {ATRIBUSI_OSM_TEKS}
                    </a>
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <p role="status" className="sr-only">
          {daftarTampil && lokal.data && !lain.memuat ? (opsi.length === 0 ? `Tidak ada tempat yang cocok dengan ${q}.` : `${opsi.length} tempat ditemukan.`) : ""}
        </p>
        {pilihan && <HasilTempat key={pathSaranTurun(pilihan)} pilihan={pilihan} onPilihTitik={onPilihTitik} onDaftar={kembaliKeDaftar} adaDaftar={tempatUrl.length >= MIN_HURUF_TEMPAT} />}
      </div>
    </section>
  );
}


/** Langkah kedua: titik turun + peta untuk tempat yang dipilih. Dipasang ulang (state sorotan bersih) setiap pilihan berganti. */
function HasilTempat({
  pilihan,
  onPilihTitik,
  onDaftar,
  adaDaftar,
}: {
  pilihan: PilihanTempat;
  onPilihTitik: (p: PilihanSaran) => void;
  onDaftar: () => void;
  adaDaftar: boolean;
}) {
  const { data, memuat, error, muatUlang } = useApi<HasilSaran>(pathSaranTurun(pilihan));
  const [hover, setHover] = useState<number | null>(null);
  const [dipilih, setDipilih] = useState<number | null>(null);

  const pilihTitik = (t: TitikSaran) => {
    setDipilih(t.titikId);
    onPilihTitik({ kriteria: `titik:${t.titikId}`, label: t.nama, jenisTitik: t.jenis });
  };

  const tombolDaftar = adaDaftar && (
    <button type="button" onClick={onDaftar} className="tautan self-start text-kecil font-medium">
      Pilih tempat lain
    </button>
  );

  return (
    <div aria-live="polite" aria-busy={memuat} className="flex flex-col gap-6">
      {memuat && <Memuat baris={2} label="Memuat titik turun" />}
      {error && (
        <div className="flex flex-col gap-3">
          <GagalMuat error={error} judul={error.status === 404 ? "Tempat tidak ditemukan" : "Titik turun belum bisa dimuat"} onCobaLagi={error.status === 404 ? undefined : muatUlang} />
          {tombolDaftar}
        </div>
      )}
      {data && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="flex flex-col gap-1">
              <h3 className="text-kartu font-medium">{data.tempat.nama}</h3>
              <p className="text-kecil text-muted">
                {data.tempat.id === null
                  ? "Tempat dari OpenStreetMap (Photon)"
                  : [data.tempat.kategori, data.tempat.kota ? daerahLandmark({ wilayah: data.tempat.wilayah, kota: data.tempat.kota }) : null].filter(Boolean).join(" · ")}
              </p>
              {tombolDaftar}
            </div>
            {data.titik.length === 0 ? (
              <p className="rounded-md border border-line bg-surface px-4 py-3 text-ink">{data.pesan ?? "Belum ada titik turun yang bisa disarankan."}</p>
            ) : (
              <>
                <p className="text-kecil text-muted">Titik turun terdekat, {keteranganUrutanSaran(data.titik)}:</p>
                <ol className="flex flex-col gap-3">
                  {data.titik.map((t, i) => (
                    <li key={t.titikId}>
                      <KartuSaranTitik
                        titik={t}
                        nomor={i + 1}
                        terpilih={dipilih === t.titikId}
                        onPilih={() => pilihTitik(t)}
                        onSorot={(on) => setHover((h) => (on ? t.titikId : h === t.titikId ? null : h))}
                      />
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
          <div className="lg:col-span-7 lg:self-start lg:sticky lg:top-6">
            <PetaSaranTurun tempat={data.tempat} titik={data.titik} sorot={hover ?? dipilih} />
          </div>
        </div>
      )}
    </div>
  );
}
