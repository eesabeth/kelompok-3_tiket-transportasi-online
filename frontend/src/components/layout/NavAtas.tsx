import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../lib/auth";
import { pathMasuk } from "../../lib/kembali";
import { Ikon } from "../ui/Ikon";
import { kelasTombol } from "../ui/Tombol";
import { TandaLintas } from "./TandaLintas";

/** `cocok`: halaman lain yang juga menandai tautan ini sebagai halaman aktif. */
type Tautan = { ke: string; label: string; akhir?: boolean; cocok?: (path: string) => boolean };

function daftarTautan(peran: "PENUMPANG" | "ADMIN" | null): Tautan[] {
  if (peran === "ADMIN") {
    return [
      { ke: "/admin", label: "Dashboard", akhir: true },
      { ke: "/admin/pemesanan", label: "Pemesanan" },
      { ke: "/admin/perjalanan", label: "Perjalanan" },
      { ke: "/admin/layanan", label: "Layanan" },
      { ke: "/admin/titik", label: "Titik" },
    ];
  }
  const tautan: Tautan[] = [{ ke: "/", label: "Cari tiket", akhir: true, cocok: (p) => p.startsWith("/cari") || p.startsWith("/perjalanan/") }];
  if (peran === "PENUMPANG") tautan.push({ ke: "/pemesanan", label: "Pemesanan saya" });
  return tautan;
}

function aktif(t: Tautan, path: string): boolean {
  const cocokUtama = t.akhir ? path === t.ke : path === t.ke || path.startsWith(`${t.ke}/`);
  return cocokUtama || (t.cocok?.(path) ?? false);
}

const KELAS_TAUTAN_NAV =
  "relative inline-flex h-11 items-center text-nav font-medium text-muted transition-colors duration-150 ease-ui hover:text-ink aria-[current=page]:text-ink after:absolute after:inset-x-0 after:bottom-1 after:h-0.5 after:scale-x-0 after:bg-ink after:transition-transform after:duration-150 hover:after:scale-x-100 aria-[current=page]:after:scale-x-100";

export function NavAtas() {
  const { pengguna, memuat, keluar } = useAuth();
  const [menuTerbuka, setMenuTerbuka] = useState(false);
  const lokasi = useLocation();
  const navigasi = useNavigate();
  const tautan = daftarTautan(pengguna?.role ?? null);

  // Pindah halaman menutup menu HP.
  useEffect(() => {
    setMenuTerbuka(false);
  }, [lokasi.pathname, lokasi.search]);

  useEffect(() => {
    if (!menuTerbuka) return;
    const tutup = (e: KeyboardEvent) => e.key === "Escape" && setMenuTerbuka(false);
    window.addEventListener("keydown", tutup);
    // Halaman di belakang menu tidak ikut bergulir selama menu terbuka.
    const html = document.documentElement;
    const overflowAwal = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tutup);
      html.style.overflow = overflowAwal;
    };
  }, [menuTerbuka]);

  const tanganiKeluar = () => {
    keluar();
    navigasi("/");
  };

  // Di halaman masuk/daftar, tautan Masuk/Daftar mempertahankan ?kembali= yang sudah ada.
  const diHalamanAuth = lokasi.pathname === "/masuk" || lokasi.pathname === "/daftar";
  const kembaliSekarang = new URLSearchParams(lokasi.search).get("kembali");
  const tautanMasuk = diHalamanAuth ? (kembaliSekarang ? pathMasuk(kembaliSekarang) : "/masuk") : pathMasuk(lokasi.pathname + lokasi.search);
  const tautanDaftar = tautanMasuk.replace("/masuk", "/daftar");

  // Header ikut alur halaman (tidak fixed/sticky), jadi isi halaman tidak pernah bergulir ke bawahnya.
  return (
    <header className="relative z-20 border-b border-line bg-ground">
      <div className="wrap flex h-[var(--nav-h)] items-center gap-8">
        <a
          href="#isi"
          className="skip-link sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-[var(--gut)] focus:z-30 focus:rounded-sm focus:bg-ink focus:px-4 focus:py-3 focus:text-ground"
        >
          Lewati ke isi
        </a>
        <Link to="/" className="flex h-11 items-center gap-2 font-display text-logo tracking-rapat text-ink" aria-label="Lintas, ke Beranda">
          <TandaLintas />
          <span>Lintas</span>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden lg:block">
          <ul className="flex items-center gap-6">
            {tautan.map((t) => (
              <li key={t.ke}>
                <Link to={t.ke} aria-current={aktif(t, lokasi.pathname) ? "page" : undefined} className={KELAS_TAUTAN_NAV}>
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto hidden items-center gap-4 lg:flex">
          {!memuat && pengguna && (
            <>
              <span className="max-w-[16ch] truncate text-kecil text-muted" title={pengguna.email}>
                {pengguna.nama}
              </span>
              <button type="button" onClick={tanganiKeluar} className={`${kelasTombol("sekunder")} min-h-11 px-4`}>
                Keluar
              </button>
            </>
          )}
          {!memuat && !pengguna && (
            <>
              <Link to={tautanDaftar} aria-current={lokasi.pathname === "/daftar" ? "page" : undefined} className={KELAS_TAUTAN_NAV}>
                Daftar
              </Link>
              <Link to={tautanMasuk} className={`${kelasTombol("sekunder")} min-h-11 px-4`}>
                Masuk
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="ml-auto inline-flex size-11 items-center justify-center rounded-sm border border-line-strong text-ink lg:hidden"
          aria-expanded={menuTerbuka}
          aria-controls="menu-hp"
          aria-label={menuTerbuka ? "Tutup menu" : "Buka menu"}
          onClick={() => setMenuTerbuka((b) => !b)}
        >
          <Ikon nama={menuTerbuka ? "silang" : "menu"} />
        </button>
      </div>

      {menuTerbuka && (
        <div id="menu-hp" className="absolute inset-x-0 top-full z-20 h-svh overflow-y-auto border-t border-line bg-ground lg:hidden">
          <nav aria-label="Navigasi utama" className="wrap">
            <ul className="flex flex-col">
              {tautan.map((t) => (
                <li key={t.ke} className="border-b border-line">
                  <Link
                    to={t.ke}
                    aria-current={aktif(t, lokasi.pathname) ? "page" : undefined}
                    className="flex h-14 items-center text-lead text-ink aria-[current=page]:font-medium aria-[current=page]:text-accent"
                  >
                    {t.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 py-6">
              {pengguna ? (
                <>
                  <p className="text-kecil text-muted">Masuk sebagai {pengguna.nama}</p>
                  <button type="button" onClick={tanganiKeluar} className={kelasTombol("sekunder", true)}>
                    Keluar
                  </button>
                </>
              ) : (
                <>
                  <Link to={tautanMasuk} className={kelasTombol("primer", true)}>
                    Masuk
                  </Link>
                  <Link to={tautanDaftar} className={kelasTombol("sekunder", true)}>
                    Daftar
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
