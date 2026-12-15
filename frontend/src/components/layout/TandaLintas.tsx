/** Tanda Lintas (hasil deal skill: `arc`): busur dari titik asal ke titik tujuan. Digambar sendiri, bukan logo operator. */
export function TandaLintas({ ukuran = 28 }: { ukuran?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={ukuran} height={ukuran} aria-hidden="true" focusable="false">
      <path d="M4.5 17a7.5 7.5 0 0 1 15 0" fill="none" className="stroke-ink" strokeWidth="2" strokeLinecap="round" />
      <circle cx="4.5" cy="17" r="2.25" className="fill-ink" />
      <circle cx="19.5" cy="17" r="2.25" className="fill-accent" />
    </svg>
  );
}
