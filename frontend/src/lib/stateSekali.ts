import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";

/**
 * Penanda sekali pakai dari state navigasi, mis. `{ baru: true }` setelah memesan.
 * State riwayat browser bertahan setelah reload, jadi penanda dibaca saat datang lalu langsung dihapus dari riwayat
 * (`replace`); nilainya tetap true selama pengguna masih di path yang sama.
 */
export function useStateNavigasiSekali(kunci: string): boolean {
  const lokasi = useLocation();
  const navigasi = useNavigate();
  const state = lokasi.state as Record<string, unknown> | null;
  const dariState = state?.[kunci] === true;
  const [pathDitandai, setPathDitandai] = useState<string | null>(dariState ? lokasi.pathname : null);
  if (dariState && pathDitandai !== lokasi.pathname) setPathDitandai(lokasi.pathname);

  useEffect(() => {
    if (!dariState) return;
    const sisa = Object.fromEntries(Object.entries(state ?? {}).filter(([k]) => k !== kunci));
    navigasi(`${lokasi.pathname}${lokasi.search}${lokasi.hash}`, { replace: true, state: Object.keys(sisa).length > 0 ? sisa : null });
  }, [dariState, state, kunci, navigasi, lokasi.pathname, lokasi.search, lokasi.hash]);

  return pathDitandai !== null && pathDitandai === lokasi.pathname;
}
