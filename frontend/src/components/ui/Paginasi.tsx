import { Ikon } from "./Ikon";
import { kelasTombol } from "./Tombol";

export function Paginasi({ page, totalPages, onPindah }: { page: number; totalPages: number; onPindah: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Halaman" className="flex items-center justify-between gap-4">
      <button type="button" className={kelasTombol("sekunder")} disabled={page <= 1} onClick={() => onPindah(page - 1)}>
        <Ikon nama="panahKiri" ukuran={18} />
        <span className="max-sm:sr-only">Sebelumnya</span>
      </button>
      <p className="angka text-center text-kecil text-muted" aria-live="polite">
        Halaman {page} dari {totalPages}
      </p>
      <button type="button" className={kelasTombol("sekunder")} disabled={page >= totalPages} onClick={() => onPindah(page + 1)}>
        <span className="max-sm:sr-only">Berikutnya</span>
        <Ikon nama="panahKanan" ukuran={18} />
      </button>
    </nav>
  );
}
