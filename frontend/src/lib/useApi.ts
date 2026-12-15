import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "./api";

type Keadaan<T> = { data: T | null; memuat: boolean; error: ApiError | null };

/**
 * GET satu path dengan useState + useEffect + AbortController. `path` null = tidak mengambil.
 * Path berubah → data lama dibuang (skeleton); `muatUlang` → data lama tetap tampil selama memuat.
 * Keadaan mencatat path pemiliknya, jadi render pertama dengan path baru sudah berstatus memuat,
 * bukan memperlihatkan data path lama selama satu frame.
 * `pertahankanData`: path berubah → data lama tetap tampil (dengan `memuat` true) sampai data baru datang;
 * dipakai halaman yang mengganti parameter kecil tanpa ingin seluruh isinya berkedip ke skeleton.
 */
export function useApi<T>(path: string | null, opsi: { pertahankanData?: boolean } = {}): Keadaan<T> & { muatUlang: () => void } {
  const pertahankan = opsi.pertahankanData ?? false;
  const [keadaan, setKeadaan] = useState<Keadaan<T> & { untuk: string | null }>({ data: null, memuat: path !== null, error: null, untuk: path });
  const [putaran, setPutaran] = useState(0);

  useEffect(() => {
    if (path === null) {
      setKeadaan({ data: null, memuat: false, error: null, untuk: null });
      return;
    }
    setKeadaan((k) => ({ data: k.untuk === path || pertahankan ? k.data : null, memuat: true, error: null, untuk: path }));
    const ac = new AbortController();
    apiFetch<T>(path, { signal: ac.signal }).then(
      (data) => setKeadaan({ data, memuat: false, error: null, untuk: path }),
      (e: unknown) => {
        if (ac.signal.aborted) return;
        setKeadaan({ data: null, memuat: false, error: e instanceof ApiError ? e : new ApiError(0, "Terjadi kesalahan yang tidak terduga."), untuk: path });
      },
    );
    return () => ac.abort();
  }, [path, putaran, pertahankan]);

  const muatUlang = useCallback(() => setPutaran((n) => n + 1), []);
  const { untuk, ...isi } = keadaan;
  const milikPathIni = untuk === path ? isi : { data: pertahankan && path !== null ? isi.data : null, memuat: path !== null, error: null };
  return { ...milikPathIni, muatUlang };
}
