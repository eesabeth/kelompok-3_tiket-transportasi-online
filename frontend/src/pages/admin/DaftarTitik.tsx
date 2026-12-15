import { DaftarAdmin } from "../../components/admin/DaftarAdmin";
import { LABEL_JENIS_TITIK } from "../../lib/label";
import type { JenisTitik } from "../../lib/tipe";

export type BarisTitik = {
  id: number;
  nama: string;
  kode: string | null;
  jenis: JenisTitik;
  kota: string;
  wilayah: string | null;
  lat: number | null;
  lng: number | null;
  jumlahLayanan: number;
};

const JENIS = Object.keys(LABEL_JENIS_TITIK) as JenisTitik[];

export default function DaftarTitik() {
  return (
    <DaftarAdmin<BarisTitik>
      judul="Titik"
      keterangan="Stasiun, terminal, agen, dan pool tempat naik atau turun. Pencarian penumpang memakai wilayah."
      endpoint="/titik"
      tambah={{ ke: "/admin/titik/baru", teks: "Tambah titik" }}
      placeholderCari="Nama, kode, kota, atau wilayah"
      namaBenda="titik"
      filter={[
        { nama: "jenis", label: "Jenis", opsi: [{ nilai: "", label: "Semua jenis" }, ...JENIS.map((j) => ({ nilai: j, label: LABEL_JENIS_TITIK[j] }))] },
      ]}
      kunci={(t) => t.id}
      tautan={(t) => `/admin/titik/${t.id}`}
      kolom={[
        { judul: "Nama", utama: true, isi: (t) => t.nama },
        { judul: "Jenis", isi: (t) => LABEL_JENIS_TITIK[t.jenis] },
        { judul: "Kode", isi: (t) => t.kode ?? <span className="text-muted">—</span> },
        { judul: "Kota", isi: (t) => t.kota },
        { judul: "Wilayah", isi: (t) => t.wilayah ?? <span className="text-muted">—</span> },
        {
          judul: "Koordinat",
          isi: (t) =>
            t.lat !== null && t.lng !== null ? (
              <span className="angka">
                {t.lat.toFixed(4)}, {t.lng.toFixed(4)}
              </span>
            ) : (
              <span className="text-muted">belum ada</span>
            ),
        },
        { judul: "Layanan", kanan: true, isi: (t) => t.jumlahLayanan },
      ]}
    />
  );
}
