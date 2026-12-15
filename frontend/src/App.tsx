import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { Kerangka } from "./components/layout/Kerangka";
import { WajibAdmin } from "./components/layout/WajibAdmin";
import { WajibMasuk } from "./components/layout/WajibMasuk";
import { AuthProvider } from "./lib/auth";
import Beranda from "./pages/Beranda";
import Daftar from "./pages/Daftar";
import DetailPemesanan from "./pages/DetailPemesanan";
import DetailPerjalanan from "./pages/DetailPerjalanan";
import HasilCari from "./pages/HasilCari";
import Masuk from "./pages/Masuk";
import PemesananSaya from "./pages/PemesananSaya";
import TidakDitemukan from "./pages/TidakDitemukan";

// Halaman admin dimuat terpisah (lazy): penumpang tidak mengunduh kode admin. Suspense ada di Kerangka.
const DaftarLayanan = lazy(() => import("./pages/admin/DaftarLayanan"));
const DaftarPemesanan = lazy(() => import("./pages/admin/DaftarPemesanan"));
const DaftarPerjalanan = lazy(() => import("./pages/admin/DaftarPerjalanan"));
const DaftarTitik = lazy(() => import("./pages/admin/DaftarTitik"));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const DetailPemesananAdmin = lazy(() => import("./pages/admin/DetailPemesananAdmin"));
const FormLayanan = lazy(() => import("./pages/admin/FormLayanan"));
const FormPerjalanan = lazy(() => import("./pages/admin/FormPerjalanan"));
const FormTitik = lazy(() => import("./pages/admin/FormTitik"));

/** Semua rute SPEC §7, plus sub-rute form admin (PLAN keputusan 13). */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Kerangka />}>
            <Route path="/" element={<Beranda />} />
            <Route path="/cari" element={<HasilCari />} />
            <Route path="/perjalanan/:id" element={<DetailPerjalanan />} />
            <Route path="/masuk" element={<Masuk />} />
            <Route path="/daftar" element={<Daftar />} />
            <Route element={<WajibMasuk />}>
              <Route path="/pemesanan" element={<PemesananSaya />} />
              <Route path="/pemesanan/:kode" element={<DetailPemesanan />} />
            </Route>
            <Route element={<WajibAdmin />}>
              <Route path="/admin" element={<Dashboard />} />
              <Route path="/admin/pemesanan" element={<DaftarPemesanan />} />
              <Route path="/admin/pemesanan/:kode" element={<DetailPemesananAdmin />} />
              <Route path="/admin/perjalanan" element={<DaftarPerjalanan />} />
              <Route path="/admin/perjalanan/baru" element={<FormPerjalanan />} />
              <Route path="/admin/perjalanan/:id" element={<FormPerjalanan />} />
              <Route path="/admin/layanan" element={<DaftarLayanan />} />
              <Route path="/admin/layanan/baru" element={<FormLayanan />} />
              <Route path="/admin/layanan/:id" element={<FormLayanan />} />
              <Route path="/admin/titik" element={<DaftarTitik />} />
              <Route path="/admin/titik/baru" element={<FormTitik />} />
              <Route path="/admin/titik/:id" element={<FormTitik />} />
            </Route>
            <Route path="*" element={<TidakDitemukan />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
