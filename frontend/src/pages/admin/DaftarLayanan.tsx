import { DaftarAdmin } from "../../components/admin/DaftarAdmin";
import { Lencana } from "../../components/ui/LencanaStatus";
import { LABEL_JENIS_TRANSPORTASI } from "../../lib/label";
import type { JenisTransportasi } from "../../lib/tipe";

type BarisLayanan = {
  id: number;
  nama: string;
  nomor: string | null;
  jenis: JenisTransportasi;
  aktif: boolean;
  kelasTersedia: string[];
  operator: { id: number; nama: string };
  asal: string | null;
  tujuan: string | null;
  jumlahTitik: number;
  jumlahPerjalanan: number;
};

export default function DaftarLayanan() {
  return (
    <DaftarAdmin<BarisLayanan>
      judul="Layanan"
      keterangan="Kereta atau bus per arah, beserta urutan titik yang dilewati. Layanan nonaktif tidak muncul di pencarian."
      endpoint="/layanan"
      tambah={{ ke: "/admin/layanan/baru", teks: "Tambah layanan" }}
      placeholderCari="Nama layanan"
      namaBenda="layanan"
      filter={[
        {
          nama: "jenisTransportasi",
          label: "Jenis",
          opsi: [
            { nilai: "", label: "Kereta dan bus" },
            { nilai: "KERETA", label: "Kereta" },
            { nilai: "BUS", label: "Bus" },
          ],
        },
      ]}
      kunci={(l) => l.id}
      tautan={(l) => `/admin/layanan/${l.id}`}
      kolom={[
        { judul: "Nama", utama: true, isi: (l) => (l.nomor ? `${l.nama} (${l.nomor})` : l.nama) },
        { judul: "Jenis", isi: (l) => `${LABEL_JENIS_TRANSPORTASI[l.jenis]} · ${l.operator.nama}` },
        { judul: "Rute", isi: (l) => (l.asal && l.tujuan ? `${l.asal} → ${l.tujuan}` : "—") },
        { judul: "Kelas", isi: (l) => l.kelasTersedia.join(", ") },
        { judul: "Titik", kanan: true, isi: (l) => l.jumlahTitik },
        { judul: "Perjalanan", kanan: true, isi: (l) => l.jumlahPerjalanan },
        { judul: "Status", isi: (l) => (l.aktif ? <Lencana nada="sukses">Aktif</Lencana> : <Lencana nada="netral">Nonaktif</Lencana>) },
      ]}
    />
  );
}
