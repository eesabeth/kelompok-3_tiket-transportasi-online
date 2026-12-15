import { formatJam, formatTanggal } from "../../lib/format";
import { LABEL_JENIS_TRANSPORTASI } from "../../lib/label";
import type { Dashboard } from "../../lib/tipe";

/** Isi meter membawa tingkat: biasa (accent), ≥ 80% (peringatan), penuh (bahaya); trek selalu warna lembut dari ramp yang sama. */
function nadaMeter(persen: number) {
  if (persen >= 100) return { isi: "bg-bahaya", trek: "bg-bahaya-soft", label: "penuh" };
  if (persen >= 80) return { isi: "bg-peringatan", trek: "bg-peringatan-soft", label: "hampir penuh" };
  return { isi: "bg-accent", trek: "bg-accent-soft", label: "" };
}

/** Meter list: 5 perjalanan 7 hari ke depan dengan okupansi segmen tertinggi (SPEC §5). */
export function TabelOkupansi({ data }: { data: Dashboard["okupansiTertinggi"] }) {
  if (data.length === 0)
    return <p className="rounded-md border border-line bg-surface px-4 py-6 text-center text-muted">Belum ada perjalanan dalam 7 hari ke depan.</p>;
  return (
    <ol className="flex flex-col divide-y divide-line rounded-md border border-line">
      {data.map((o) => {
        const n = nadaMeter(o.persen);
        const persen = Math.min(100, Math.max(0, o.persen));
        return (
          <li key={o.perjalananId} className="flex flex-col gap-2 px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0">
                <span className="block truncate font-medium text-ink">{o.layanan.nama}</span>
                <span className="angka block text-kecil text-muted">
                  {LABEL_JENIS_TRANSPORTASI[o.layanan.jenis]} · {o.kelas} · {formatTanggal(o.waktuBerangkat)}, {formatJam(o.waktuBerangkat)}
                </span>
              </span>
              <span className="angka shrink-0 text-right">
                <span className="block font-medium text-ink">{o.persen.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%</span>
                <span className="block text-kecil text-muted">
                  {o.terisi}/{o.kapasitas} kursi{n.label ? ` · ${n.label}` : ""}
                </span>
              </span>
            </div>
            <div
              role="meter"
              aria-valuemin={0}
              aria-valuemax={o.kapasitas}
              aria-valuenow={o.terisi}
              aria-label={`Okupansi ${o.layanan.nama}`}
              aria-valuetext={`${o.terisi} dari ${o.kapasitas} kursi terisi`}
              className={`h-2 w-full overflow-hidden rounded-full ${n.trek}`}
            >
              <div className={`h-full rounded-full ${n.isi}`} style={{ width: `${persen}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
