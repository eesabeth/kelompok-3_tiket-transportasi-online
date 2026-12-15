import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router";
import { Ikon } from "./Ikon";

export type VarianTombol = "primer" | "sekunder" | "bahaya";

const DASAR =
  "gerak-tombol inline-flex min-h-12 items-center justify-center gap-2 rounded-sm px-6 text-isi font-medium whitespace-nowrap select-none disabled:cursor-not-allowed aria-disabled:cursor-not-allowed";

const VARIAN: Record<VarianTombol, string> = {
  primer: "bg-accent text-on-accent hover:bg-accent-hover disabled:bg-surface disabled:text-muted aria-disabled:bg-surface aria-disabled:text-muted",
  sekunder:
    "border border-line-strong bg-ground text-ink hover:border-ink hover:bg-surface disabled:border-line disabled:text-muted aria-disabled:border-line aria-disabled:text-muted",
  bahaya: "border border-bahaya bg-ground text-bahaya hover:bg-bahaya-soft disabled:border-line disabled:text-muted",
};

/** Kelas tombol; dipakai juga oleh tautan yang tampil sebagai tombol. */
export function kelasTombol(varian: VarianTombol = "primer", lebarPenuh = false): string {
  return `${DASAR} ${VARIAN[varian]}${lebarPenuh ? " w-full" : ""}`;
}

/** Panah di akhir tombol primer untuk aksi maju (skill: tampilan tombol `arrow`). */
function Panah() {
  return (
    <span className="inline-flex transition-transform duration-150 ease-ui group-hover:translate-x-[3px]">
      <Ikon nama="panahKanan" ukuran={18} />
    </span>
  );
}

type PropsTombol = ButtonHTMLAttributes<HTMLButtonElement> & {
  varian?: VarianTombol;
  panah?: boolean;
  lebarPenuh?: boolean;
  memuat?: boolean;
  children: ReactNode;
};

export function Tombol({
  varian = "primer",
  panah = false,
  lebarPenuh = false,
  memuat = false,
  className = "",
  type = "button",
  disabled,
  children,
  ...rest
}: PropsTombol) {
  return (
    <button
      type={type}
      disabled={disabled || memuat}
      aria-busy={memuat || undefined}
      className={`group ${kelasTombol(varian, lebarPenuh)} ${className}`}
      {...rest}
    >
      {children}
      {panah && <Panah />}
    </button>
  );
}

type PropsTautanTombol = LinkProps & { varian?: VarianTombol; panah?: boolean; lebarPenuh?: boolean };

export function TautanTombol({ varian = "primer", panah = false, lebarPenuh = false, className = "", children, ...rest }: PropsTautanTombol) {
  return (
    <Link className={`group ${kelasTombol(varian, lebarPenuh)} ${className}`} {...rest}>
      {children}
      {panah && <Panah />}
    </Link>
  );
}
