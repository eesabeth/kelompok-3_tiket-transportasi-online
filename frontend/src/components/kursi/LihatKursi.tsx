import { useState } from "react";
import type { ApiError } from "../../lib/api";
import { gerbongAwal } from "../../lib/kursi";
import type { DenahKursi as DataDenah } from "../../lib/tipe";
import { GagalMuat } from "../ui/GagalMuat";
import { Memuat } from "../ui/Memuat";
import { DenahKursi, KeteranganKursi, PilihGerbong } from "./DenahKursi";

type Props = {
  data: DataDenah | null;
  memuat: boolean;
  error: ApiError | null;
  onCobaLagi: () => void;
  /** Jumlah penumpang yang sedang dipilih: dipakai untuk memilih gerbong awal yang masih muat. */
  jumlah: number;
};

/** Denah kursi baca saja untuk tamu (SPEC §7.2): status kursi segmen ini terlihat, memilih kursi perlu masuk. */
export function LihatKursi({ data, memuat, error, onCobaLagi, jumlah }: Props) {
  const [gerbong, setGerbong] = useState<number | null>(null);

  let isi;
  if (error && !data) {
    isi = <GagalMuat error={error} judul="Denah kursi belum bisa dimuat" onCobaLagi={onCobaLagi} />;
  } else if (!data) {
    isi = <Memuat baris={1} label="Memuat denah kursi" />;
  } else {
    const bagian = Math.min(gerbong ?? gerbongAwal(data, Array.from({ length: jumlah }, () => null)), data.denah.bagian.length - 1);
    isi = (
      <div className="flex flex-col gap-4">
        <PilihGerbong denah={data.denah} bagian={bagian} onPilih={setGerbong} />
        <KeteranganKursi denganDipilih={false} />
        <DenahKursi denah={data.denah} bagian={bagian} pilihan={[]} bacaSaja />
        <p role="status" className="text-kecil text-muted">
          {memuat ? "Memperbarui denah…" : `Sisa ${data.sisaKursi} dari ${data.kapasitas} kursi untuk segmen ini.`}
        </p>
      </div>
    );
  }

  return (
    <section aria-labelledby="judul-lihat-kursi" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 id="judul-lihat-kursi" className="text-kartu font-medium text-ink">
          Denah kursi
        </h3>
        <p className="text-kecil text-muted">Kursi yang masih tersedia untuk titik naik dan turun yang Anda pilih. Masuk untuk memilih kursi dan memesan.</p>
      </div>
      {isi}
    </section>
  );
}
