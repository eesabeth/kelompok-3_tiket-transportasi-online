import { formatJam } from "../../lib/format";
import type { TitikRuteDetail } from "../../lib/tipe";
import { Field, atributField } from "../ui/Field";
import { Pilihan } from "../ui/Pilihan";

type Props = {
  rute: TitikRuteDetail[];
  asalUrutan: number;
  tujuanUrutan: number;
  onUbah: (asalTitikId: number, tujuanTitikId: number) => void;
  nonaktif?: boolean;
};

/** Titik naik = titik bisaNaik sebelum tujuan; titik turun = titik bisaTurun setelah asal. Nilai disimpan di URL oleh halaman. */
export function PilihTitik({ rute, asalUrutan, tujuanUrutan, onUbah, nonaktif = false }: Props) {
  const asal = rute.find((t) => t.urutan === asalUrutan);
  const tujuan = rute.find((t) => t.urutan === tujuanUrutan);
  const opsiAsal = rute.filter((t) => t.bisaNaik && t.urutan < tujuanUrutan);
  const opsiTujuan = rute.filter((t) => t.bisaTurun && t.urutan > asalUrutan);
  const label = (t: TitikRuteDetail) => `${formatJam(t.waktu)} · ${t.nama}`;
  if (!asal || !tujuan) return null;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field label="Naik di" nama="titik-naik">
        <Pilihan
          {...atributField("titik-naik")}
          value={String(asal.titikId)}
          disabled={nonaktif}
          onChange={(e) => onUbah(Number(e.target.value), tujuan.titikId)}
          opsi={opsiAsal.map((t) => ({ nilai: String(t.titikId), label: label(t) }))}
        />
      </Field>
      <Field label="Turun di" nama="titik-turun">
        <Pilihan
          {...atributField("titik-turun")}
          value={String(tujuan.titikId)}
          disabled={nonaktif}
          onChange={(e) => onUbah(asal.titikId, Number(e.target.value))}
          opsi={opsiTujuan.map((t) => ({ nilai: String(t.titikId), label: label(t) }))}
        />
      </Field>
    </div>
  );
}
