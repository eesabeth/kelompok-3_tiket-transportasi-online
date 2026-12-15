import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../../lib/auth";
import { pathMasuk } from "../../lib/kembali";
import { Memuat } from "../ui/Memuat";

/** Rute yang butuh masuk. Belum masuk (atau sesi berakhir karena 401) → /masuk?kembali=<path+query>. */
export function WajibMasuk() {
  const { pengguna, memuat, sesiBerakhir } = useAuth();
  const lokasi = useLocation();
  if (memuat) {
    return (
      <div className="wrap py-12">
        <Memuat baris={2} label="Memeriksa sesi" />
      </div>
    );
  }
  if (!pengguna) return <Navigate to={`${pathMasuk(lokasi.pathname + lokasi.search)}${sesiBerakhir ? "&alasan=sesi" : ""}`} replace />;
  return <Outlet />;
}
