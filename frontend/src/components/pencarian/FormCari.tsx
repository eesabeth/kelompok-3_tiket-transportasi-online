import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { JUMLAH_PENUMPANG, type JumlahPenumpang, type NilaiCari, type PilihanTitik } from "../../lib/cari";
import { formatTanggalKalender, hariIniWIB } from "../../lib/format";
import { LABEL_JENIS_TRANSPORTASI } from "../../lib/label";
import type { JenisTransportasi } from "../../lib/tipe";
import { Field, atributField } from "../ui/Field";
import { Ikon } from "../ui/Ikon";
import { Input } from "../ui/Input";
import { Pilihan } from "../ui/Pilihan";
import { Tombol } from "../ui/Tombol";
import { AutocompleteTitik } from "./AutocompleteTitik";

type ErrorForm = Partial<Record<"asal" | "tujuan" | "tanggal", string>>;

const JENIS: JenisTransportasi[] = ["KERETA", "BUS"];

/** Pilihan titik spesifik (stasiun/terminal) tidak berlaku lagi kalau jenis transportasi berganti; wilayah tetap. */
const tetapBerlaku = (p: PilihanTitik | null) => (p?.kriteria.startsWith("wilayah:") ? p : null);

/** Tujuan yang diisi dari luar form (kartu saran turun). `versi` naik setiap kali kartu diklik, walau titiknya sama. */
export type TujuanLuar = { pilihan: PilihanTitik; jenis: JenisTransportasi; versi: number };

type Props = { awal?: Partial<NilaiCari>; onCari: (n: NilaiCari) => void; tujuanLuar?: TujuanLuar | null };

export function FormCari({ awal = {}, onCari, tujuanLuar = null }: Props) {
  const hariIni = hariIniWIB();
  const [jenis, setJenis] = useState<JenisTransportasi>(awal.jenisTransportasi ?? "KERETA");
  const [asal, setAsal] = useState<PilihanTitik | null>(awal.asal ?? null);
  const [tujuan, setTujuan] = useState<PilihanTitik | null>(awal.tujuan ?? null);
  const [tanggal, setTanggal] = useState(awal.tanggal && awal.tanggal >= hariIni ? awal.tanggal : hariIni);
  const [jumlah, setJumlah] = useState<JumlahPenumpang>(awal.jumlah ?? 1);
  const [error, setError] = useState<ErrorForm>({});
  const [statusForm, setStatusForm] = useState("");

  // Tujuan dari kartu saran: state disesuaikan saat render (pola React "adjusting state when a prop changes").
  const [versiLuar, setVersiLuar] = useState(tujuanLuar?.versi ?? 0);
  if (tujuanLuar && tujuanLuar.versi !== versiLuar) {
    setVersiLuar(tujuanLuar.versi);
    if (tujuanLuar.jenis !== jenis) {
      setJenis(tujuanLuar.jenis);
      setAsal(tetapBerlaku(asal));
    }
    setTujuan(tujuanLuar.pilihan);
    setError((e) => ({ ...e, tujuan: undefined }));
  }
  // Setelah tujuan terisi: gulir ke form dan fokus ke isian berikutnya yang perlu diisi.
  const refForm = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!versiLuar || !refForm.current) return;
    const halus = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    refForm.current.scrollIntoView({ behavior: halus ? "smooth" : "auto", block: "start" });
    const asalKosong = !(document.getElementById("cari-asal") as HTMLInputElement | null)?.value;
    const sasaran = asalKosong ? document.getElementById("cari-asal") : refForm.current.querySelector<HTMLElement>('button[type="submit"]');
    sasaran?.focus({ preventScroll: true });
  }, [versiLuar]);

  const gantiJenis = (j: JenisTransportasi) => {
    if (j === jenis) return;
    setJenis(j);
    setAsal(tetapBerlaku(asal));
    setTujuan(tetapBerlaku(tujuan));
  };

  // Pola radiogroup: panah kiri/kanan memindah pilihan dan fokus.
  const refJenis = useRef<(HTMLButtonElement | null)[]>([]);
  const tombolJenis = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const i = (JENIS.indexOf(jenis) + 1) % JENIS.length;
    gantiJenis(JENIS[i]!);
    refJenis.current[i]?.focus();
  };

  const tukar = () => {
    setAsal(tujuan);
    setTujuan(asal);
    setError((e) => ({ ...e, asal: undefined, tujuan: undefined }));
  };

  const kirim = (e: FormEvent) => {
    e.preventDefault();
    const err: ErrorForm = {};
    if (!asal) err.asal = "Pilih kota atau titik asal dari daftar saran.";
    if (!tujuan) err.tujuan = "Pilih kota atau titik tujuan dari daftar saran.";
    else if (asal && asal.kriteria === tujuan.kriteria) err.tujuan = "Tujuan harus berbeda dari asal.";
    if (!tanggal) err.tanggal = "Isi tanggal berangkat.";
    else if (tanggal < hariIni) err.tanggal = "Tanggal berangkat tidak boleh sebelum hari ini.";
    setError(err);
    const jumlahError = Object.keys(err).length;
    setStatusForm(jumlahError ? `${jumlahError} isian perlu diperbaiki.` : "");
    const pertama = (["asal", "tujuan", "tanggal"] as const).find((k) => err[k]);
    if (pertama) {
      document.getElementById(`cari-${pertama}`)?.focus();
      return;
    }
    onCari({ jenisTransportasi: jenis, asal: asal!, tujuan: tujuan!, tanggal, jumlah });
  };

  return (
    <form ref={refForm} onSubmit={kirim} noValidate aria-label="Cari perjalanan" className="flex scroll-mt-6 flex-col gap-6">
      {/* data-ui: bagian form ini adalah UI produk yang hidup (skill: "its own UI as live HTML"); tombol cari di luar. */}
      <div data-ui="form-cari" className="flex flex-col gap-6">
        <div role="radiogroup" aria-label="Jenis transportasi" className="flex w-fit gap-1 rounded-full bg-surface p-1" onKeyDown={tombolJenis}>
          {JENIS.map((j, i) => (
            <button
              key={j}
              ref={(el) => {
                refJenis.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={jenis === j}
              tabIndex={jenis === j ? 0 : -1}
              onClick={() => gantiJenis(j)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-isi font-medium text-muted transition-colors duration-150 ease-ui hover:text-ink aria-checked:bg-ink aria-checked:text-ground"
            >
              <Ikon nama={j === "KERETA" ? "kereta" : "bus"} ukuran={18} />
              {LABEL_JENIS_TRANSPORTASI[j]}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-6">
          <AutocompleteTitik
            label="Asal"
            nama="cari-asal"
            kolomTempat="asal"
            jenisTransportasi={jenis}
            nilai={asal}
            onPilih={(p) => {
              setAsal(p);
              if (p) setError((x) => ({ ...x, asal: undefined }));
            }}
            error={error.asal}
            placeholder="Kota, stasiun, atau tempat asal"
          />
          <div className="relative">
            <button
              type="button"
              onClick={tukar}
              aria-label="Tukar asal dan tujuan"
              title="Tukar asal dan tujuan"
              className="gerak-tombol absolute -top-[22px] right-0 z-10 inline-flex size-11 items-center justify-center rounded-full border border-line-strong bg-ground text-ink hover:border-ink"
            >
              <Ikon nama="tukar" />
            </button>
            <AutocompleteTitik
              label="Tujuan"
              nama="cari-tujuan"
              jenisTransportasi={jenis}
              nilai={tujuan}
              onPilih={(p) => {
                setTujuan(p);
                if (p) setError((x) => ({ ...x, tujuan: undefined }));
              }}
              kolomTempat="tujuan"
              error={error.tujuan}
              placeholder="Kota, stasiun, atau tempat tujuan"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-6">
          <Field label="Tanggal berangkat" nama="cari-tanggal" error={error.tanggal} bantuan={tanggal ? formatTanggalKalender(tanggal) : undefined}>
            <Input
              {...atributField("cari-tanggal", error.tanggal, tanggal ? "ada" : undefined)}
              type="date"
              min={hariIni}
              value={tanggal}
              onChange={(e) => {
                setTanggal(e.target.value);
                setError((x) => ({ ...x, tanggal: undefined }));
              }}
            />
          </Field>
          <Field label="Jumlah penumpang" nama="cari-jumlah">
            <Pilihan
              {...atributField("cari-jumlah")}
              value={String(jumlah)}
              onChange={(e) => setJumlah(Number(e.target.value) as JumlahPenumpang)}
              opsi={JUMLAH_PENUMPANG.map((n) => ({ nilai: String(n), label: `${n} orang` }))}
            />
          </Field>
        </div>
      </div>

      <Tombol type="submit" panah lebarPenuh>
        Cari perjalanan
      </Tombol>
      <p role="status" className="-mt-3 text-kecil text-bahaya empty:hidden">
        {statusForm}
      </p>
    </form>
  );
}
