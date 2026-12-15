import { useAuth } from "../../lib/auth";
import { useJudulHalaman } from "../../lib/label";
import { Kosong } from "../ui/Kosong";
import { TautanTombol } from "../ui/Tombol";
import { WajibMasuk } from "./WajibMasuk";

function KhususAdmin() {
  useJudulHalaman("Halaman khusus admin");
  return (
    <div className="wrap py-12">
      <h1 className="mb-6 text-judul tracking-display">Halaman khusus admin</h1>
      <Kosong
        judul="Akun Anda tidak punya akses ke halaman ini"
        pesan="Halaman ini hanya untuk admin Lintas. Sebagai penumpang, Anda bisa mencari tiket dan melihat pemesanan Anda."
        aksi={
          <TautanTombol to="/pemesanan" varian="sekunder">
            Lihat pemesanan saya
          </TautanTombol>
        }
      />
    </div>
  );
}

/** Rute admin: belum masuk → /masuk (lewat WajibMasuk); penumpang → halaman "Halaman khusus admin". */
export function WajibAdmin() {
  const { pengguna } = useAuth();
  if (pengguna && pengguna.role !== "ADMIN") return <KhususAdmin />;
  return <WajibMasuk />;
}
