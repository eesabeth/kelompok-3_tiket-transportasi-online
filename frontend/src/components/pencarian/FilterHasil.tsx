import type { ArahUrutan, FilterHasil as NilaiFilter, UrutanHasil } from "../../lib/cari";
import { Field, atributField } from "../ui/Field";
import { Pilihan } from "../ui/Pilihan";

const URUTAN: { nilai: `${UrutanHasil}-${ArahUrutan}`; label: string }[] = [
  { nilai: "berangkat-asc", label: "Berangkat paling awal" },
  { nilai: "berangkat-desc", label: "Berangkat paling akhir" },
  { nilai: "harga-asc", label: "Harga termurah" },
  { nilai: "harga-desc", label: "Harga termahal" },
  { nilai: "durasi-asc", label: "Durasi tersingkat" },
  { nilai: "durasi-desc", label: "Durasi terlama" },
];

type Props = { kelasTersedia: string[]; memuatKelas?: boolean; nilai: NilaiFilter; onUbah: (f: NilaiFilter) => void };

/** Filter kelas dan urutan; nilainya disimpan di query string oleh halaman (SPEC §7). */
export function FilterHasil({ kelasTersedia, memuatKelas = false, nilai, onUbah }: Props) {
  // Kelas dari URL yang tidak ada di daftar tetap ditampilkan supaya pilihan saat ini terlihat.
  const kelas = nilai.kelas && !kelasTersedia.includes(nilai.kelas) ? [...kelasTersedia, nilai.kelas] : kelasTersedia;
  return (
    <section aria-labelledby="judul-filter" className="flex flex-col gap-4">
      <h2 id="judul-filter" className="sr-only lg:not-sr-only lg:text-h2">
        Saring dan urutkan
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-1">
        <Field label="Kelas" nama="filter-kelas">
          <Pilihan
            {...atributField("filter-kelas")}
            value={nilai.kelas ?? ""}
            disabled={memuatKelas}
            onChange={(e) => onUbah({ ...nilai, kelas: e.target.value || undefined })}
            opsi={[{ nilai: "", label: memuatKelas ? "Memuat kelas…" : "Semua kelas" }, ...kelas.map((k) => ({ nilai: k, label: k }))]}
          />
        </Field>
        <Field label="Urutkan" nama="filter-urutan">
          <Pilihan
            {...atributField("filter-urutan")}
            value={`${nilai.sort}-${nilai.order}`}
            onChange={(e) => {
              const [sort, order] = e.target.value.split("-") as [UrutanHasil, ArahUrutan];
              onUbah({ ...nilai, sort, order });
            }}
            opsi={URUTAN}
          />
        </Field>
      </div>
    </section>
  );
}
