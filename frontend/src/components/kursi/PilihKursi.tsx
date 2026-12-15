import { useState } from "react";
import type { ApiError } from "../../lib/api";
import { gerbongAwal, labelKursi } from "../../lib/kursi";
import type { DenahKursi as DataDenah } from "../../lib/tipe";
import { GagalMuat } from "../ui/GagalMuat";
import { Memuat } from "../ui/Memuat";
import { DenahKursi, KeteranganKursi, PilihGerbong } from "./DenahKursi";

type Props = {
  data: DataDenah | null;
  lihatPenanda: boolean;
  memuat: boolean;
  error: ApiError | null;
  onCobaLagi: () => void;
  pilihan: (string | null)[];
  /** Penumpang yang sedang dipilihkan kursinya. */
  aktif: number;
  namaPenumpang: string[];
  /** Error per penumpang (`penumpang.<i>.kodeKursi`) dari validasi form atau API. */
  errors: Record<string, string>;
  /** Pemberitahuan kursi yang dilepas (ganti segmen, 409). */
  pemberitahuan: string | null;
  onPilihKursi: (kode: string) => void;
  onPilihPenumpang: (i: number) => void;
};

/** Pilih kursi di form pemesanan (SPEC §7.2): urutan penumpang, pilihan gerbong (kereta), keterangan, denah. */
export function PilihKursi({ data, lihatPenanda, memuat, error, onCobaLagi, pilihan, aktif, namaPenumpang, errors, pemberitahuan, onPilihKursi, onPilihPenumpang }: Props) {
  const [gerbong, setGerbong] = useState<number | null>(null);

  let isi;
  if (error && !data) {
    isi = <GagalMuat error={error} judul="Denah kursi belum bisa dimuat" onCobaLagi={onCobaLagi} />;
  } else if (!data) {
    isi = <Memuat baris={1} label="Memuat denah kursi" />;
  } else {
    const kursiPerempuan = lihatPenanda ? data.kursiPerempuan : undefined;
    const bagian = Math.min(gerbong ?? gerbongAwal(data, pilihan), data.denah.bagian.length - 1);
    isi = (
      <div className="flex flex-col gap-4">
        {data.sisaKursi < pilihan.length && (
          <p role="status" className="rounded-md border border-peringatan bg-peringatan-soft px-4 py-3 text-kecil text-ink">
            Sisa kursi di segmen ini {data.sisaKursi}, kurang dari {pilihan.length} penumpang. Kurangi jumlah penumpang atau pilih titik naik/turun lain.
          </p>
        )}
        <PilihGerbong denah={data.denah} bagian={bagian} onPilih={setGerbong} />
        <KeteranganKursi denganPerempuan={kursiPerempuan !== undefined} />
        <DenahKursi denah={data.denah} kursiPerempuan={kursiPerempuan} bagian={bagian} pilihan={pilihan} nonaktif={memuat} onPilih={onPilihKursi} />
        {error && !memuat ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-kecil text-bahaya">
            <span>Denah belum bisa diperbarui: {error.message}</span>
            <button type="button" onClick={onCobaLagi} className="tautan min-h-11 font-medium text-accent">
              Coba lagi
            </button>
          </div>
        ) : (
          <p role="status" className="text-kecil text-muted">
            {memuat ? "Memperbarui denah…" : `Sisa ${data.sisaKursi} dari ${data.kapasitas} kursi untuk segmen ini.`}
          </p>
        )}
      </div>
    );
  }

  return (
    <section aria-labelledby="judul-kursi" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 id="judul-kursi" className="text-kartu font-medium text-ink">
          Pilih kursi
        </h3>
        <p className="text-kecil text-muted">
          Pilih penumpang, lalu kursinya. Kursi dipegang untuk Anda sejak pemesanan dibuat; kalau tidak dibayar sampai batas bayar, kursi dilepas lagi.
        </p>
      </div>

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {pilihan.map((kode, i) => {
          const kunci = `penumpang.${i}.kodeKursi`;
          const nama = namaPenumpang[i]?.trim();
          return (
            <li key={i} className="flex flex-col gap-1">
              <button
                id={`pesan-${kunci}`}
                type="button"
                aria-pressed={i === aktif}
                aria-invalid={errors[kunci] ? true : undefined}
                aria-describedby={errors[kunci] ? `pesan-${kunci}-error` : undefined}
                onClick={() => onPilihPenumpang(i)}
                className={`gerak-tombol flex min-h-11 w-full items-center justify-between gap-3 rounded-sm border px-3 py-2 text-left ${
                  i === aktif ? "border-accent bg-accent-soft" : errors[kunci] ? "border-bahaya bg-ground" : "border-line-strong bg-ground"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`angka flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-label font-medium ${kode ? "bg-accent text-on-accent" : "border border-line-strong text-ink"}`}
                  >
                    {i + 1}
                  </span>
                  <span className="truncate text-kecil text-ink">{nama ? nama : `Penumpang ${i + 1}`}</span>
                </span>
                <span className={`shrink-0 text-kecil ${kode ? "font-medium text-ink" : "text-muted"}`}>
                  {kode ? labelKursi(kode).teks : i === aktif ? "Pilih kursi" : "Belum ada kursi"}
                </span>
              </button>
              {errors[kunci] && (
                <p id={`pesan-${kunci}-error`} className="text-kecil text-bahaya">
                  {errors[kunci]}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {pemberitahuan && (
        <p role="alert" className="rounded-md border border-peringatan bg-peringatan-soft px-4 py-3 text-kecil text-ink">
          {pemberitahuan}
        </p>
      )}

      {isi}
    </section>
  );
}
