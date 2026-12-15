import { DaftarAdmin } from "../../components/admin/DaftarAdmin";
import { formatJam, formatRupiah, formatTanggal } from "../../lib/format";
import { LABEL_JENIS_TRANSPORTASI, LABEL_SUMBER_DATA } from "../../lib/label";
import type { JenisTransportasi, SumberData } from "../../lib/tipe";

type BarisPerjalanan = {
  id: number;
  kelas: string;
  waktuBerangkat: string;
  waktuTiba: string;
  durasiMenit: number;
  kapasitas: number;
  hargaPenuh: number;
  sumberJadwal: SumberData;
  layanan: { id: number; nama: string; jenis: JenisTransportasi };
  jumlahPemesanan: number;
};

export default function DaftarPerjalanan() {
  return (
    <DaftarAdmin<BarisPerjalanan>
      judul="Perjalanan"
      keterangan="Jadwal per layanan dan kelas. Tanggal dan jam dalam WIB."
      endpoint="/perjalanan"
      tambah={{ ke: "/admin/perjalanan/baru", teks: "Tambah perjalanan" }}
      placeholderCari="Nama layanan"
      namaBenda="perjalanan"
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
        { nama: "tanggal", label: "Tanggal berangkat", tipe: "date" },
      ]}
      kunci={(p) => p.id}
      tautan={(p) => `/admin/perjalanan/${p.id}`}
      kolom={[
        { judul: "Layanan", utama: true, isi: (p) => p.layanan.nama },
        { judul: "Kelas", isi: (p) => `${LABEL_JENIS_TRANSPORTASI[p.layanan.jenis]} · ${p.kelas}` },
        {
          judul: "Berangkat",
          isi: (p) => (
            <span className="angka">
              {formatTanggal(p.waktuBerangkat)}, {formatJam(p.waktuBerangkat)}
            </span>
          ),
        },
        {
          judul: "Tiba",
          isi: (p) => (
            <span className="angka">
              {formatTanggal(p.waktuTiba)}, {formatJam(p.waktuTiba)}
            </span>
          ),
        },
        { judul: "Kapasitas", kanan: true, isi: (p) => p.kapasitas },
        { judul: "Harga penuh", kanan: true, isi: (p) => formatRupiah(p.hargaPenuh) },
        { judul: "Pemesanan", kanan: true, isi: (p) => p.jumlahPemesanan },
        { judul: "Sumber", isi: (p) => LABEL_SUMBER_DATA[p.sumberJadwal] },
      ]}
    />
  );
}
