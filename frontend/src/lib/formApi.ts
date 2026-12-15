import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError } from "./api";

/**
 * Keadaan kirim form ke API: error per field (400 `errors`) dan pesan umum (401/409/jaringan).
 * Setelah error per field muncul, fokus pindah ke isian pertama yang salah (`<awalan>-<field>`).
 * Pasang `hapusErrorIsian` di `<form onChange>`: mengubah isian bernama `<awalan>-<field>` menghapus error isian itu saja.
 */
export function useKirimForm(awalan: string, urutanField: string[]) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pesan, setPesan] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  const kunciField = urutanField.join(",");
  useEffect(() => {
    const pertama = kunciField.split(",").find((f) => errors[f]);
    if (pertama) document.getElementById(`${awalan}-${pertama}`)?.focus();
  }, [errors, awalan, kunciField]);

  const kirim = async (aksi: () => Promise<unknown>): Promise<boolean> => {
    setErrors({});
    setPesan(null);
    setMengirim(true);
    try {
      await aksi();
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.errors && Object.keys(e.errors).some((k) => urutanField.includes(k))) {
        setErrors(e.errors);
        const lain = Object.entries(e.errors).filter(([k]) => !urutanField.includes(k));
        if (lain.length) setPesan(lain.map(([, v]) => v).join(" "));
      } else {
        setPesan(e instanceof ApiError ? e.message : "Terjadi kesalahan yang tidak terduga.");
      }
      return false;
    } finally {
      setMengirim(false);
    }
  };

  /** Hapus error `field` beserta turunannya (`rute` → `rute.0.titikId`). */
  const hapusError = useCallback((...field: string[]) => {
    setErrors((e) => {
      const kena = (k: string) => field.some((f) => k === f || k.startsWith(`${f}.`));
      return Object.keys(e).some(kena) ? Object.fromEntries(Object.entries(e).filter(([k]) => !kena(k))) : e;
    });
  }, []);

  const hapusErrorIsian = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      const nama = (e.target as { name?: unknown }).name;
      if (typeof nama === "string" && nama.startsWith(`${awalan}-`)) hapusError(nama.slice(awalan.length + 1));
    },
    [awalan, hapusError],
  );

  return { errors, pesan, mengirim, kirim, setErrors, setPesan, hapusError, hapusErrorIsian };
}
