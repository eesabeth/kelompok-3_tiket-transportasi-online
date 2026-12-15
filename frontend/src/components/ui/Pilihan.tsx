import type { SelectHTMLAttributes } from "react";
import { Ikon } from "./Ikon";
import { KELAS_KONTROL } from "./Input";

export type OpsiPilihan = { nilai: string; label: string };

type PropsPilihan = Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> & { opsi: OpsiPilihan[] };

export function Pilihan({ opsi, className = "", ...rest }: PropsPilihan) {
  return (
    <div className={`relative ${className}`}>
      <select className={`${KELAS_KONTROL} appearance-none pr-11`} {...rest}>
        {opsi.map((o) => (
          <option key={o.nilai} value={o.nilai}>
            {o.label}
          </option>
        ))}
      </select>
      <Ikon nama="chevronBawah" ukuran={18} className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-muted" />
    </div>
  );
}
