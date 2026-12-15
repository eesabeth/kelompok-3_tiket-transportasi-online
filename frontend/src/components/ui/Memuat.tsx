/** Skeleton diam (tanpa kilau bergerak, sesuai aturan "tidak ada loop"). */
export function Memuat({ baris = 3, label = "Memuat data" }: { baris?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">{label}…</span>
      {Array.from({ length: baris }, (_, i) => (
        <div key={i} aria-hidden="true" className="flex flex-col gap-3 rounded-lg border border-line p-6">
          <div className="h-4 w-2/5 rounded-sm bg-surface" />
          <div className="h-7 w-3/4 rounded-sm bg-surface" />
          <div className="h-4 w-1/3 rounded-sm bg-surface" />
        </div>
      ))}
    </div>
  );
}
