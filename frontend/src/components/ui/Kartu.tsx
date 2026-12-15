import type { HTMLAttributes } from "react";

/** Satu resep kartu: latar ground, garis 1 px, radius lg, tanpa bayangan diam. `bertautan` → naik 2 px saat hover. */
export function Kartu({ bertautan = false, className = "", ...rest }: HTMLAttributes<HTMLDivElement> & { bertautan?: boolean }) {
  return <div className={`rounded-lg border border-line bg-ground ${bertautan ? "gerak-kartu" : ""} ${className}`} {...rest} />;
}
