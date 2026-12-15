import { samarkanIdentitas } from "../../lib/format";
import { labelKursi } from "../../lib/kursi";

type Penumpang = { nama: string; nomorIdentitas: string; kodeKursi: string; kodeTiket: string | null };

/** E-tiket per penumpang; tampil saat DIKONFIRMASI atau SELESAI. Kode tiket ditunjukkan ke petugas bersama identitas dan kursinya. */
export function ETiket({ penumpang }: { penumpang: Penumpang[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {penumpang.map((p, i) => (
        <li key={`${p.kodeTiket}-${i}`} className="flex flex-col gap-3 rounded-lg border border-line bg-ground p-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-kecil text-muted">Penumpang {i + 1}</span>
            <span className="text-kecil text-muted">E-tiket</span>
          </div>
          <p className="angka text-h2 font-medium tracking-[0.08em] text-ink">{p.kodeTiket ?? "—"}</p>
          <KursiTiket kode={p.kodeKursi} />
          <div className="flex flex-col gap-0.5 border-t border-dashed border-line-strong pt-3">
            <span className="font-medium text-ink">{p.nama}</span>
            <span className="angka text-kecil text-muted">{samarkanIdentitas(p.nomorIdentitas)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Gerbong dan kursi sebagai dua kolom yang mudah dibaca petugas; bus hanya kursi. */
function KursiTiket({ kode }: { kode: string }) {
  const k = labelKursi(kode);
  return (
    <dl className="flex gap-6">
      {k.gerbong !== null && (
        <div className="flex flex-col">
          <dt className="text-label text-muted">Gerbong</dt>
          <dd className="angka text-kartu font-medium text-ink">{k.gerbong}</dd>
        </div>
      )}
      <div className="flex flex-col">
        <dt className="text-label text-muted">Kursi</dt>
        <dd className="angka text-kartu font-medium text-ink">{k.kursi}</dd>
      </div>
    </dl>
  );
}
