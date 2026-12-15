import { useEffect, useRef, useState } from "react";
import { ApiError, apiFetch } from "./api";

type Keadaan<T> = {
  data: T | null;
  /** true selama permintaan berjalan (muatan pertama atau polling). */
  memuat: boolean;
  /** Gagal sebelum ada data sama sekali. */
  error: ApiError | null;
  /** Gagal saat polling; data terakhir tetap ditampilkan. */
  errorPolling: ApiError | null;
};

const keApiError = (e: unknown) => (e instanceof ApiError ? e : new ApiError(0, "Terjadi kesalahan yang tidak terduga."));

/**
 * GET berkala (dashboard): `setInterval` dengan cleanup dan AbortController. Data lama tidak pernah dibuang:
 * saat memuat ulang, saat filter (path) berganti, maupun saat polling gagal (→ `errorPolling`).
 */
export function usePolling<T>(path: string, intervalMs: number): Keadaan<T> & { muatUlang: () => void } {
  const [keadaan, setKeadaan] = useState<Keadaan<T>>({ data: null, memuat: true, error: null, errorPolling: null });
  const [putaran, setPutaran] = useState(0);
  const adaData = useRef(false);

  useEffect(() => {
    let ac: AbortController | null = null;
    const ambil = () => {
      ac?.abort();
      const sekarang = new AbortController();
      ac = sekarang;
      setKeadaan((k) => ({ ...k, memuat: true }));
      apiFetch<T>(path, { signal: sekarang.signal }).then(
        (data) => {
          adaData.current = true;
          setKeadaan({ data, memuat: false, error: null, errorPolling: null });
        },
        (e: unknown) => {
          if (sekarang.signal.aborted) return;
          const err = keApiError(e);
          setKeadaan((k) => (adaData.current ? { ...k, memuat: false, errorPolling: err } : { data: null, memuat: false, error: err, errorPolling: null }));
        },
      );
    };
    ambil();
    const t = window.setInterval(ambil, intervalMs);
    return () => {
      window.clearInterval(t);
      ac?.abort();
    };
  }, [path, intervalMs, putaran]);

  return { ...keadaan, muatUlang: () => setPutaran((n) => n + 1) };
}
