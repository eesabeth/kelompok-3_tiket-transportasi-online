import { ApiError } from "../../lib/api";
import { Ikon } from "./Ikon";
import { Tombol } from "./Tombol";

/** Pesan error API. "Coba lagi" hanya untuk gagal jaringan/server (bukan 400/404 yang tidak akan berubah). */
export function GagalMuat({ error, onCobaLagi, judul = "Data belum bisa dimuat" }: { error: ApiError | Error; onCobaLagi?: () => void; judul?: string }) {
  const status = error instanceof ApiError ? error.status : 0;
  const bisaDiulang = onCobaLagi && (status === 0 || status >= 500);
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-bahaya bg-bahaya-soft px-6 py-6 text-ink">
      <p className="flex items-center gap-2 font-medium text-bahaya">
        <Ikon nama="peringatan" />
        {judul}
      </p>
      <p className="max-w-[62ch]">{error.message}</p>
      {error instanceof ApiError && error.errors && (
        <ul className="list-disc pl-5">
          {Object.entries(error.errors).map(([k, v]) => (
            <li key={k}>{v}</li>
          ))}
        </ul>
      )}
      {bisaDiulang && (
        <Tombol varian="sekunder" onClick={onCobaLagi}>
          <Ikon nama="ulang" ukuran={18} />
          Coba lagi
        </Tombol>
      )}
    </div>
  );
}
