import { useState, type FormEvent } from "react";
import { LABEL_JENIS_TRANSPORTASI } from "../../lib/label";
import { adaFilter, gantiFilter, type ParamDaftar, type UrutanDaftar } from "../../lib/paramDaftar";
import { LABEL_STATUS } from "../../lib/status";
import type { JenisTransportasi, Opsi, StatusPemesanan } from "../../lib/tipe";
import { Field, atributField } from "../ui/Field";
import { Ikon } from "../ui/Ikon";
import { Input } from "../ui/Input";
import { Pilihan } from "../ui/Pilihan";
import { Tombol } from "../ui/Tombol";

type Props = {
  nilai: ParamDaftar;
  opsi: Opsi | null;
  onUbah: (p: ParamDaftar) => void;
  /** Dashboard admin (G2) memakai filter yang sama tanpa urutan. */
  tanpaUrutan?: boolean;
  /** Error validasi dari API (mis. errors.tanggalSampai). */
  errors?: Record<string, string>;
};

const URUTAN: { nilai: string; label: string }[] = [
  { nilai: "dibuat:desc", label: "Terbaru dipesan" },
  { nilai: "dibuat:asc", label: "Terlama dipesan" },
  { nilai: "berangkat:asc", label: "Berangkat paling awal" },
  { nilai: "berangkat:desc", label: "Berangkat paling akhir" },
  { nilai: "total:desc", label: "Total tertinggi" },
  { nilai: "total:asc", label: "Total terendah" },
];
const URUTAN_BAWAAN = "dibuat:desc";

/** Cari + filter + urutan daftar pemesanan. Pilihan langsung berlaku; teks cari berlaku saat dikirim. */
export function FilterPemesanan({ nilai, opsi, onUbah, tanpaUrutan = false, errors = {} }: Props) {
  const [teks, setTeks] = useState(nilai.q ?? "");
  // URL berubah dari luar (back/forward, hapus filter) → isian cari ikut.
  const [qTerakhir, setQTerakhir] = useState(nilai.q);
  if (nilai.q !== qTerakhir) {
    setQTerakhir(nilai.q);
    setTeks(nilai.q ?? "");
  }
  const ubah = (perubahan: Partial<ParamDaftar>) => onUbah(gantiFilter(nilai, perubahan));
  const kirimCari = (e: FormEvent) => {
    e.preventDefault();
    ubah({ q: teks.trim() || undefined });
  };
  // HP: filter dilipat supaya daftar tidak terdorong ke bawah oleh enam isian; mulai lg selalu terbuka.
  const [buka, setBuka] = useState(false);
  const jumlahFilter = [nilai.status, nilai.jenisTransportasi, nilai.tanggalDari, nilai.tanggalSampai].filter(Boolean).length + (nilai.sort ? 1 : 0);
  const urutan = nilai.sort ? `${nilai.sort}:${nilai.order ?? "desc"}` : URUTAN_BAWAAN;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <form role="search" onSubmit={kirimCari} className={`flex items-end gap-2 sm:col-span-2 lg:col-span-12`}>
          <Field label="Cari" nama="filter-q" className="min-w-0 flex-1">
            <Input
              {...atributField("filter-q")}
              type="search"
              placeholder="Kode pemesanan, nama penumpang, atau layanan"
              value={teks}
              onChange={(e) => setTeks(e.target.value)}
            />
          </Field>
          <Tombol type="submit" varian="sekunder" aria-label="Cari pemesanan">
            <Ikon nama="cari" ukuran={18} />
            <span className="max-sm:sr-only">Cari</span>
          </Tombol>
        </form>
        <button
          type="button"
          aria-expanded={buka}
          aria-controls="filter-lanjutan"
          onClick={() => setBuka((x) => !x)}
          className="flex min-h-11 items-center justify-between gap-2 rounded-md border border-line-strong px-4 text-isi font-medium text-ink sm:col-span-2 lg:hidden"
        >
          <span>
            Filter{tanpaUrutan ? "" : " dan urutan"}
            {jumlahFilter > 0 && <span className="angka text-muted"> ({jumlahFilter} aktif)</span>}
          </span>
          <Ikon nama="chevronBawah" ukuran={18} className={`transition-transform duration-150 ease-ui ${buka ? "rotate-180" : ""}`} />
        </button>
        <div
          id="filter-lanjutan"
          className={`${buka ? "grid" : "hidden"} grid-cols-1 gap-4 sm:col-span-2 sm:grid-cols-2 lg:col-span-12 lg:grid ${tanpaUrutan ? "lg:grid-cols-4" : "lg:grid-cols-5"} lg:items-end`}
        >
          {!tanpaUrutan && (
            <Field label="Urutkan" nama="filter-urutan" className="sm:col-span-2 lg:col-span-1">
              <Pilihan
                {...atributField("filter-urutan")}
                value={urutan}
                opsi={URUTAN}
                onChange={(e) => {
                  const [sort, order] = e.target.value.split(":") as [UrutanDaftar, "asc" | "desc"];
                  ubah(e.target.value === URUTAN_BAWAAN ? { sort: undefined, order: undefined } : { sort, order });
                }}
              />
            </Field>
          )}
          <Field label="Status" nama="filter-status">
            <Pilihan
              {...atributField("filter-status")}
              value={nilai.status ?? ""}
              disabled={!opsi}
              opsi={[{ nilai: "", label: "Semua status" }, ...(opsi?.status ?? []).map((s) => ({ nilai: s, label: LABEL_STATUS[s] }))]}
              onChange={(e) => ubah({ status: (e.target.value || undefined) as StatusPemesanan | undefined })}
            />
          </Field>
          <Field label="Jenis" nama="filter-jenis">
            <Pilihan
              {...atributField("filter-jenis")}
              value={nilai.jenisTransportasi ?? ""}
              disabled={!opsi}
              opsi={[{ nilai: "", label: "Kereta dan bus" }, ...(opsi?.jenisTransportasi ?? []).map((j) => ({ nilai: j, label: LABEL_JENIS_TRANSPORTASI[j] }))]}
              onChange={(e) => ubah({ jenisTransportasi: (e.target.value || undefined) as JenisTransportasi | undefined })}
            />
          </Field>
          <Field label="Naik dari tanggal" nama="filter-tanggalDari" error={errors.tanggalDari}>
            <Input
              {...atributField("filter-tanggalDari", errors.tanggalDari)}
              type="date"
              value={nilai.tanggalDari ?? ""}
              onChange={(e) => ubah({ tanggalDari: e.target.value || undefined })}
            />
          </Field>
          <Field label="Sampai tanggal" nama="filter-tanggalSampai" error={errors.tanggalSampai}>
            <Input
              {...atributField("filter-tanggalSampai", errors.tanggalSampai)}
              type="date"
              min={nilai.tanggalDari}
              value={nilai.tanggalSampai ?? ""}
              onChange={(e) => ubah({ tanggalSampai: e.target.value || undefined })}
            />
          </Field>
        </div>
      </div>
      {adaFilter(nilai) && (
        <button
          type="button"
          onClick={() => onUbah(tanpaUrutan ? {} : { sort: nilai.sort, order: nilai.order })}
          className="w-fit text-kecil font-medium text-accent underline-offset-4 hover:underline"
        >
          Hapus semua filter
        </button>
      )}
    </div>
  );
}
