import { useEffect, useId, useRef, type ReactNode } from "react";
import { Ikon } from "./Ikon";

/** Dialog modal memakai elemen <dialog> bawaan (fokus terkurung, Esc menutup). */
export function Dialog({ terbuka, judul, onTutup, children }: { terbuka: boolean; judul: string; onTutup: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const idJudul = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (terbuka && !d.open) d.showModal();
    if (!terbuka && d.open) d.close();
  }, [terbuka]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idJudul}
      onCancel={(e) => {
        e.preventDefault();
        onTutup();
      }}
      className="m-auto w-[min(100%-2*var(--gut),32rem)] rounded-lg border border-line bg-ground p-0 text-ink backdrop:bg-ink/40"
    >
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
        <h2 id={idJudul} className="text-h2">
          {judul}
        </h2>
        <button
          type="button"
          onClick={onTutup}
          aria-label="Tutup"
          className="-mr-2 inline-flex size-11 items-center justify-center rounded-sm text-muted hover:bg-surface hover:text-ink"
        >
          <Ikon nama="silang" />
        </button>
      </div>
      <div className="px-6 py-6">{children}</div>
    </dialog>
  );
}
