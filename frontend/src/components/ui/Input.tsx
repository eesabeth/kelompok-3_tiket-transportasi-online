import type { InputHTMLAttributes } from "react";

/** Kelas kontrol isian: tinggi 48 px, teks 16 px (HP tidak memperbesar halaman), tepi 3:1. */
export const KELAS_KONTROL =
  "min-h-12 w-full rounded-sm border border-line-strong bg-ground px-4 text-isi text-ink placeholder:text-muted transition-colors duration-150 ease-ui hover:border-ink focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent aria-invalid:border-bahaya disabled:bg-surface disabled:text-muted";

export function Input({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${KELAS_KONTROL} ${className}`} {...rest} />;
}
