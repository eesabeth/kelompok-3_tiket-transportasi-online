import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { FormCari, type TujuanLuar } from "../components/pencarian/FormCari";
import { SaranTurun, type PilihanSaran } from "../components/saran/SaranTurun";
import { Kartu } from "../components/ui/Kartu";
import { bacaQueryCari, keQueryCari } from "../lib/cari";
import { useJudulHalaman } from "../lib/label";

const LANGKAH = [
  "Cari perjalanan, lalu pilih titik naik dan turun di rutenya.",
  "Isi data penumpang, transfer, dan unggah bukti bayar.",
  "E-tiket terbit setelah pembayaran diverifikasi.",
];

export default function Beranda() {
  useJudulHalaman("Tiket kereta dan bus antarkota di Pulau Jawa");
  const [params] = useSearchParams();
  const navigasi = useNavigate();
  const awal = bacaQueryCari(params);
  const [tujuanLuar, setTujuanLuar] = useState<TujuanLuar | null>(null);
  const [umumkan, setUmumkan] = useState("");
  const pilihSaran = (p: PilihanSaran) => {
    setTujuanLuar((x) => ({
      pilihan: { kriteria: p.kriteria, label: p.label },
      jenis: p.jenisTitik === "STASIUN" ? "KERETA" : "BUS",
      versi: (x?.versi ?? 0) + 1,
    }));
    setUmumkan(`Tujuan pencarian diisi: ${p.label}.`);
  };

  // Tinggi header = --nav-h + garis bawah 1px; header + hero = tepat satu layar.
  return (
    <>
      <section aria-labelledby="judul-beranda" className="min-h-[calc(100svh-var(--nav-h)-1px)] bg-surface pt-6 pb-6 sm:pt-12 sm:pb-12 lg:pb-16">
        <div className="wrap">
          <div className="hero-text grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-6">
            <div className="flex flex-col gap-4 sm:gap-6 lg:col-span-5">
              <h1 id="judul-beranda" className="text-h1 tracking-display text-ink">
                Tiket kereta dan bus antarkota di Pulau Jawa
              </h1>
              <p className="max-w-[42ch] text-lead text-ink">
                Bandingkan jadwal kereta dan bus, lihat jalurnya di peta, lalu pesan untuk satu sampai empat penumpang.
              </p>
              <ol className="mt-2 hidden flex-col gap-4 border-t border-line pt-6 sm:flex">
                {LANGKAH.map((l, i) => (
                  <li key={l} className="flex gap-4">
                    <span className="angka inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-line-strong text-label font-medium text-ink">
                      {i + 1}
                    </span>
                    <span className="text-isi text-ink">{l}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="lg:col-span-6 lg:col-start-7">
              <Kartu className="p-4 sm:p-8">
                <FormCari awal={awal} tujuanLuar={tujuanLuar} onCari={(n) => navigasi(`/cari?${keQueryCari(n)}`)} />
              </Kartu>
            </div>
          </div>
        </div>
      </section>
      <SaranTurun onPilihTitik={pilihSaran} />
      <p role="status" className="sr-only">
        {umumkan}
      </p>
    </>
  );
}
