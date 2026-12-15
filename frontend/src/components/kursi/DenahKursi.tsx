import { useRef, useState, type KeyboardEvent } from "react";
import { kursiPerGerbong, kursiTetangga, type ArahPanah } from "../../lib/kursi";
import type { DenahKursi as DataDenah, KursiDenah } from "../../lib/tipe";
import { Ikon } from "../ui/Ikon";

type Bagian = DataDenah["denah"]["bagian"][number];

const WARNA_PEREMPUAN = "border-[#e879ad] bg-[#fbcfe8] text-[#871344]";

type Props = {
  kursiPerempuan?: string[];
  denah: DataDenah["denah"];
  /** Bagian yang tampil (indeks `denah.bagian`): gerbong untuk kereta, satu kabin untuk bus. */
  bagian: number;
  /** Kode kursi per penumpang (null = belum memilih). */
  pilihan: (string | null)[];
  /** true selama denah dimuat ulang: kursi tidak bisa dipilih. */
  nonaktif?: boolean;
  /** Tamu: kursi hanya ditampilkan (gambar berlabel), bukan tombol. */
  bacaSaja?: boolean;
  onPilih?: (kode: string) => void;
};

const PANAH: Record<string, ArahPanah> = { ArrowLeft: "kiri", ArrowRight: "kanan", ArrowUp: "atas", ArrowDown: "bawah" };
/** Lebar kolom kursi dan lorong (px): kursi 44 px = target sentuh minimal (SPEC §7.2). */
const KOLOM_KURSI = "2.75rem";
const KOLOM_LORONG = "2rem";

function kolomGrid(jumlahKolom: number, lorongSetelah: number): string {
  return [...Array.from({ length: lorongSetelah }, () => KOLOM_KURSI), KOLOM_LORONG, ...Array.from({ length: jumlahKolom - lorongSetelah }, () => KOLOM_KURSI)].join(" ");
}

/** Kursi awal yang menerima Tab: kursi pilihan pertama di bagian ini, lalu kursi tersedia pertama, lalu kursi pertama. */
function kursiAwal(b: Bagian, pilihan: (string | null)[]): string | null {
  const semua = b.baris.flatMap((r) => r.kursi.filter((k): k is KursiDenah => k !== null));
  return (semua.find((k) => pilihan.includes(k.kode)) ?? semua.find((k) => k.status === "TERSEDIA") ?? semua[0])?.kode ?? null;
}

/**
 * Denah satu bagian (gerbong atau kabin bus). Satu langkah Tab (roving tabindex), panah berpindah antar kursi,
 * Enter/Spasi memilih. Status tidak hanya warna: tersedia = kotak bergaris + nomor, terisi = abu + silang atau merah muda + ikon perempuan sesuai izin,
 * dipilih = aksen + nomor penumpang (SPEC §7.2).
 */
export function DenahKursi({ denah, kursiPerempuan, bagian, pilihan, nonaktif = false, bacaSaja = false, onPilih }: Props) {
  const perempuan = new Set(kursiPerempuan);
  const b = denah.bagian[bagian] ?? denah.bagian[0]!;
  const tombol = useRef(new Map<string, HTMLButtonElement>());
  const [fokus, setFokus] = useState<string | null>(null);
  const semuaKode = new Set(b.baris.flatMap((r) => r.kursi.flatMap((k) => (k ? [k.kode] : []))));
  const fokusAktif = fokus !== null && semuaKode.has(fokus) ? fokus : kursiAwal(b, pilihan);
  const kolom = kolomGrid(denah.kolom.length, denah.lorongSetelahKolom);
  const idPetunjuk = `petunjuk-denah-${bagian}`;

  const tekanTombol = (e: KeyboardEvent<HTMLButtonElement>, kode: string) => {
    const arah = PANAH[e.key];
    if (!arah) return;
    e.preventDefault();
    const tujuan = kursiTetangga(b.baris, kode, arah);
    setFokus(tujuan);
    tombol.current.get(tujuan)?.focus();
  };

  const sel = (isi: string, i: number) => (
    <span key={`h-${i}`} aria-hidden="true" className="flex h-6 items-end justify-center text-label text-muted">
      {isi}
    </span>
  );

  return (
    <div className="flex flex-col gap-2">
      {!bacaSaja && (
        <p id={idPetunjuk} className="sr-only">
          Gunakan tombol panah untuk berpindah kursi, lalu Enter atau Spasi untuk memilih.
        </p>
      )}
      <div
        className="max-h-[26rem] overflow-auto overscroll-contain rounded-md border border-line bg-surface p-3 sm:p-4"
        aria-busy={nonaktif || undefined}
      >
        <div role="group" aria-label={`Denah kursi ${b.nama}`} aria-describedby={bacaSaja ? undefined : idPetunjuk} className="mx-auto grid w-max gap-2" style={{ gridTemplateColumns: kolom }}>
          {/* Kepala: huruf kolom; bus juga menggambar kursi supir di depan kanan. */}
          {denah.supir && (
            <>
              <span aria-hidden="true" className="col-span-2 flex h-11 items-center text-label text-muted">
                Depan
              </span>
              <span aria-hidden="true" />
              {denah.kolom.slice(denah.lorongSetelahKolom, -1).map((_, i) => (
                <span key={`kosong-${i}`} aria-hidden="true" />
              ))}
              <span role="img" aria-label="Kursi supir" className="flex h-11 w-11 items-center justify-center rounded-sm border border-dashed border-line-strong text-muted">
                <Ikon nama="setir" ukuran={20} />
              </span>
            </>
          )}
          {denah.kolom.flatMap((h, i) => (i === denah.lorongSetelahKolom ? [sel("", -1), sel(h, i)] : [sel(h, i)]))}

          {b.baris.map((r) =>
            r.kursi.flatMap((k, i) => {
              const lorong =
                i === denah.lorongSetelahKolom ? [
                  <span key={`lorong-${r.nomor}`} aria-hidden="true" className="angka flex h-11 items-center justify-center text-label text-muted">
                    {r.nomor}
                  </span>,
                ] : [];
              if (!k) return [...lorong, <span key={`kosong-${r.nomor}-${i}`} aria-hidden="true" />];
              const penumpang = pilihan.indexOf(k.kode);
              const terisi = k.status === "TERISI";
              const terisiPerempuan = terisi && perempuan.has(k.kode);
              const status = penumpang >= 0 ? `dipilih untuk penumpang ${penumpang + 1}` : terisiPerempuan ? "terisi penumpang perempuan" : terisi ? "terisi" : "tersedia";
              const gaya =
                penumpang >= 0
                  ? "border-accent bg-accent font-medium text-on-accent"
                  : terisi
                    ? "cursor-not-allowed " + (terisiPerempuan ? WARNA_PEREMPUAN : "border-line bg-netral-soft text-muted")
                    : `border-line-strong bg-ground text-ink${bacaSaja ? "" : " hover:border-accent"}`;
              const labelKursi = `Kursi ${k.label}${b.nomor !== null ? `, ${b.nama.toLowerCase()}` : ""}, ${status}`;
              const isiKursi = penumpang >= 0 ? penumpang + 1 : terisiPerempuan ? <Ikon nama="perempuan" ukuran={20} /> : terisi ? <Ikon nama="silang" ukuran={16} /> : k.label;
              if (bacaSaja) {
                return [
                  ...lorong,
                  <span
                    key={k.kode}
                    role="img"
                    aria-label={labelKursi}
                    className={`angka flex h-11 w-11 items-center justify-center rounded-sm border text-label ${gaya.replace("cursor-not-allowed ", "")}`}
                  >
                    {isiKursi}
                  </span>,
                ];
              }
              return [
                ...lorong,
                <button
                  key={k.kode}
                  ref={(el) => {
                    if (el) tombol.current.set(k.kode, el);
                    else tombol.current.delete(k.kode);
                  }}
                  type="button"
                  tabIndex={k.kode === fokusAktif ? 0 : -1}
                  aria-label={labelKursi}
                  aria-pressed={penumpang >= 0}
                  aria-disabled={terisi || nonaktif || undefined}
                  onFocus={() => setFokus(k.kode)}
                  onKeyDown={(e) => tekanTombol(e, k.kode)}
                  onClick={() => {
                    setFokus(k.kode);
                    if (!terisi && !nonaktif) onPilih?.(k.kode);
                  }}
                  className={`angka gerak-tombol flex h-11 w-11 items-center justify-center rounded-sm border text-label ${gaya}`}
                >
                  {isiKursi}
                </button>,
              ];
            }),
          )}
        </div>
      </div>
    </div>
  );
}

/** Keterangan status kursi, dengan bentuk yang sama seperti di denah. */
export function KeteranganKursi({ denganDipilih = true, denganPerempuan = false }: { denganDipilih?: boolean; denganPerempuan?: boolean }) {
  const kotak = "flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border text-label leading-none";
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-2 text-kecil text-ink">
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className={`${kotak} border-line-strong bg-ground text-ink`}>
          1A
        </span>
        Tersedia
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className={`${kotak} border-line bg-netral-soft text-muted`}>
          <Ikon nama="silang" ukuran={12} />
        </span>
        Terisi
      </li>
      {denganPerempuan && (
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className={kotak + " " + WARNA_PEREMPUAN}>
            <Ikon nama="perempuan" ukuran={16} />
          </span>
          Terisi penumpang perempuan
        </li>
      )}
      {denganDipilih && (
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className={`${kotak} border-accent bg-accent font-medium text-on-accent`}>
            1
          </span>
          Dipilih (nomor penumpang)
        </li>
      )}
    </ul>
  );
}

/** Tombol gerbong (kereta) dengan jumlah kursi tersedia; bus (satu bagian) tidak menampilkan apa pun. */
export function PilihGerbong({ denah, bagian, onPilih }: { denah: DataDenah["denah"]; bagian: number; onPilih: (i: number) => void }) {
  if (denah.bagian.length <= 1) return null;
  const tersedia = kursiPerGerbong(denah);
  return (
    <div role="group" aria-label="Pilih gerbong" className="grid grid-cols-3 gap-2">
      {denah.bagian.map((b, i) => (
        <button
          key={b.nama}
          type="button"
          aria-pressed={i === bagian}
          onClick={() => onPilih(i)}
          className={`gerak-tombol flex min-h-11 flex-col items-center justify-center rounded-sm border px-2 py-1 text-center ${
            i === bagian ? "border-accent bg-accent-soft font-medium text-ink" : "border-line-strong bg-ground text-ink"
          }`}
        >
          <span className="text-kecil">{b.nama}</span>
          <span className="angka text-label font-normal text-muted">{tersedia[i]} tersedia</span>
        </button>
      ))}
    </div>
  );
}
