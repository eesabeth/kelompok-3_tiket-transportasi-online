/** Ikon garis sederhana (SVG, 24×24, stroke currentColor). Tanpa emoji (SPEC §7). */
const JALUR = {
  panahKanan: "M5 12h14M13 6l6 6-6 6",
  panahKiri: "M19 12H5M11 6l-6 6 6 6",
  tukar: "M7 4v16M7 4 3.5 7.5M7 4l3.5 3.5M17 20V4m0 16-3.5-3.5M17 20l3.5-3.5",
  kereta: "M7 3h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm-3 8h16M8 21l2-4m6 4-2-4M8.5 14h.01M15.5 14h.01",
  bus: "M6 3h12a2 2 0 0 1 2 2v12H4V5a2 2 0 0 1 2-2Zm-2 9h16M7 17v3m10-3v3M7.5 14.5h.01m9 0h.01M4 7h16",
  kalender: "M7 3v3m10-3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
  orang: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0",
  titik: "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  chevronBawah: "m6 9 6 6 6-6",
  perempuan: "M12 14a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11Zm0 0v8m-3.5-4h7",
  silang: "M6 6l12 12M18 6 6 18",
  menu: "M4 7h16M4 12h16M4 17h16",
  peringatan: "M12 9v4m0 4h.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  info: "M12 8h.01M11 12h1v5h1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  ulang: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
  cari: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4.5 4.5",
  urut: "M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3",
  setir: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-9-3h6m6 0h6m-9 3v6",
} as const;

export type NamaIkon = keyof typeof JALUR;

export function Ikon({ nama, ukuran = 20, className }: { nama: NamaIkon; ukuran?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={ukuran}
      height={ukuran}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d={JALUR[nama]} />
    </svg>
  );
}
