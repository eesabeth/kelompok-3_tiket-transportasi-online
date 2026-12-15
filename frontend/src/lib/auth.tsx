import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { EVENT_KELUAR, KUNCI_TOKEN, apiFetch } from "./api";
import type { HasilMasuk, Pengguna } from "./tipe";

type NilaiAuth = {
  pengguna: Pengguna | null;
  /** true selama sesi dari token tersimpan sedang diperiksa ke GET /auth/saya. */
  memuat: boolean;
  masuk: (email: string, password: string) => Promise<Pengguna>;
  daftar: (data: { nama: string; email: string; password: string; jenisKelamin: string }) => Promise<Pengguna>;
  lengkapiProfil: (jenisKelamin: string) => Promise<void>;
  keluar: () => void;
  /** true kalau sesi ditutup karena 401 (token tidak berlaku lagi), bukan karena tombol Keluar. */
  sesiBerakhir: boolean;
};

const KonteksAuth = createContext<NilaiAuth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [pengguna, setPengguna] = useState<Pengguna | null>(null);
  const [memuat, setMemuat] = useState(() => localStorage.getItem(KUNCI_TOKEN) !== null);
  const [sesiBerakhir, setSesiBerakhir] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(KUNCI_TOKEN)) return;
    const ac = new AbortController();
    apiFetch<{ pengguna: Pengguna }>("/auth/saya", { signal: ac.signal })
      .then((r) => setPengguna(r.pengguna))
      .catch(() => {
        if (!ac.signal.aborted) setPengguna(null);
      })
      .finally(() => {
        if (!ac.signal.aborted) setMemuat(false);
      });
    return () => ac.abort();
  }, []);

  useEffect(() => {
    const diKeluarkan = () => {
      setPengguna(null);
      setSesiBerakhir(true);
    };
    // Hapus denah pribadi jika tab lain mengganti akun atau mengakhiri sesi.
    const sinkronkanSesi = (e: StorageEvent) => {
      if (e.storageArea === localStorage && (e.key === KUNCI_TOKEN || e.key === null)) window.location.reload();
    };
    window.addEventListener("storage", sinkronkanSesi);
    window.addEventListener(EVENT_KELUAR, diKeluarkan);
    return () => {
      window.removeEventListener("storage", sinkronkanSesi);
      window.removeEventListener(EVENT_KELUAR, diKeluarkan);
    };
  }, []);

  const simpan = useCallback((h: HasilMasuk) => {
    localStorage.setItem(KUNCI_TOKEN, h.token);
    setPengguna(h.pengguna);
    setSesiBerakhir(false);
    return h.pengguna;
  }, []);

  const masuk = useCallback(
    async (email: string, password: string) => simpan(await apiFetch<HasilMasuk>("/auth/masuk", { method: "POST", body: { email, password } })),
    [simpan],
  );
  const daftar = useCallback(
    async (data: { nama: string; email: string; password: string; jenisKelamin: string }) => simpan(await apiFetch<HasilMasuk>("/auth/daftar", { method: "POST", body: data })),
    [simpan],
  );
  const lengkapiProfil = useCallback(async (jenisKelamin: string) => {
    const { pengguna } = await apiFetch<{ pengguna: Pengguna }>("/auth/saya", { method: "PATCH", body: { jenisKelamin } });
    setPengguna((lama) => lama?.id === pengguna.id ? pengguna : lama);
  }, []);
  const keluar = useCallback(() => {
    localStorage.removeItem(KUNCI_TOKEN);
    setPengguna(null);
    setSesiBerakhir(false);
  }, []);

  const nilai = useMemo(() => ({ pengguna, memuat, masuk, daftar, lengkapiProfil, keluar, sesiBerakhir }), [pengguna, memuat, masuk, daftar, lengkapiProfil, keluar, sesiBerakhir]);
  return <KonteksAuth.Provider value={nilai}>{children}</KonteksAuth.Provider>;
}

export function useAuth(): NilaiAuth {
  const nilai = useContext(KonteksAuth);
  if (!nilai) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return nilai;
}
