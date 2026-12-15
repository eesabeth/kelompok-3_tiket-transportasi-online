import { Suspense, useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { useAuth } from "../../lib/auth";
import { LengkapiProfil } from "../auth/LengkapiProfil";
import { Memuat } from "../ui/Memuat";
import { NavAtas } from "./NavAtas";

/** Layout semua halaman: header tetap, isi, footer satu baris. */
export function Kerangka() {
  const { pengguna } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <NavAtas />
      <main id="isi" tabIndex={-1} className="flex-1 outline-none">
        {/* Halaman lazy (admin): kerangka tetap tampil selama kodenya dimuat. */}
        <Suspense
          fallback={
            <div className="wrap py-12">
              <Memuat baris={4} label="Memuat halaman" />
            </div>
          }
        >
          {pengguna?.role === "PENUMPANG" && !pengguna.jenisKelamin ? <LengkapiProfil /> : <Outlet />}
        </Suspense>
      </main>
      <footer className="border-t border-line">
        <div className="wrap grid grid-cols-1 gap-2 py-8 text-kecil text-muted lg:grid-cols-12 lg:gap-6">
          <p className="lg:col-span-6">© 2026 Lintas</p>
          <p className="lg:col-span-6 lg:col-start-7">
            Proyek kuliah Pemrograman Web. Jadwal dan harga sebagian disimulasikan; tidak ada tiket yang benar-benar dijual.
          </p>
        </div>
      </footer>
    </>
  );
}
