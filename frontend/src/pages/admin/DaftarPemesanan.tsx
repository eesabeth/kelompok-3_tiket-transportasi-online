import { useLocation } from "react-router";
import { HalamanDaftarPemesanan } from "../../components/pemesanan/HalamanDaftarPemesanan";
import { TautanTombol } from "../../components/ui/Tombol";

/** /admin/pemesanan: daftar UTAMA semua pemesanan (GET /pemesanan, admin melihat semua). Filter sama dengan dashboard. */
export default function DaftarPemesanan() {
  const { search } = useLocation();
  // Dashboard menerima filter yang sama (tanpa urutan/halaman); tautan balik membawa filter yang sedang aktif.
  const sp = new URLSearchParams(search);
  for (const k of ["sort", "order", "page"]) sp.delete(k);
  const keDashboard = sp.toString() ? `/admin?${sp}` : "/admin";
  return (
    <HalamanDaftarPemesanan
      judul="Semua pemesanan"
      tautan={(kode) => `/admin/pemesanan/${kode}`}
      tampilkanPemesan
      aksi={
        <TautanTombol to={keDashboard} varian="sekunder" className="w-full sm:w-auto">
          Dashboard dengan filter ini
        </TautanTombol>
      }
      kosong={{ judul: "Belum ada pemesanan", pesan: "Pemesanan dari penumpang akan muncul di sini." }}
    />
  );
}
