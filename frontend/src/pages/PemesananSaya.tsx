import { HalamanDaftarPemesanan } from "../components/pemesanan/HalamanDaftarPemesanan";
import { TautanTombol } from "../components/ui/Tombol";

export default function PemesananSaya() {
  return (
    <HalamanDaftarPemesanan
      judul="Pemesanan saya"
      tautan={(kode) => `/pemesanan/${kode}`}
      aksi={
        <TautanTombol to="/" varian="sekunder" className="w-full sm:w-auto">
          Cari tiket
        </TautanTombol>
      }
      kosong={{
        judul: "Belum ada pemesanan",
        pesan: "Pemesanan yang Anda buat akan muncul di sini, lengkap dengan status pembayarannya.",
        aksi: (
          <TautanTombol to="/" panah>
            Cari tiket
          </TautanTombol>
        ),
      }}
    />
  );
}
