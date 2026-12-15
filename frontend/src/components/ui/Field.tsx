import type { ReactNode } from "react";
import { Ikon } from "./Ikon";

/** Atribut untuk kontrol di dalam Field: id, name, aria-invalid, aria-describedby. */
export function atributField(nama: string, error?: string, bantuan?: string) {
  // Bantuan disembunyikan selama ada error (lihat Field), jadi hanya salah satunya yang dirujuk.
  const keterangan = error ? `${nama}-error` : bantuan ? `${nama}-bantuan` : "";
  return {
    id: nama,
    name: nama,
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": keterangan || undefined,
  };
}

type PropsField = { label: string; nama: string; error?: string; children: ReactNode; bantuan?: string; className?: string };

/** Label di atas kontrol, bantuan dan error di bawahnya (error dari API per field, SPEC §7). */
export function Field({ label, nama, error, children, bantuan, className = "" }: PropsField) {
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={nama} className="text-kecil font-medium text-ink">
        {label}
      </label>
      {children}
      {bantuan && !error && (
        <p id={`${nama}-bantuan`} className="text-kecil text-muted">
          {bantuan}
        </p>
      )}
      {error && (
        <p id={`${nama}-error`} className="flex items-start gap-1.5 text-kecil text-bahaya">
          <Ikon nama="peringatan" ukuran={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
