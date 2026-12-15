import { formatJam, selisihHariWIB } from "../../lib/format";
import { LABEL_JENIS_TITIK } from "../../lib/label";
import type { TitikRuteDetail } from "../../lib/tipe";

type Props = { rute: TitikRuteDetail[]; asalUrutan: number; tujuanUrutan: number };

/** Semua titik berurutan; segmen penumpang (asal → tujuan) disorot dengan garis aksen dan latar accent-soft. */
export function TimelineRute({ rute, asalUrutan, tujuanUrutan }: Props) {
  const hariPertama = rute[0]?.waktu;
  return (
    <ol className="flex flex-col">
      {rute.map((t, i) => {
        const dalam = t.urutan >= asalUrutan && t.urutan <= tujuanUrutan;
        const ujung = t.urutan === asalUrutan ? "naik" : t.urutan === tujuanUrutan ? "turun" : null;
        const atasDisorot = t.urutan > asalUrutan && t.urutan <= tujuanUrutan;
        const bawahDisorot = t.urutan >= asalUrutan && t.urutan < tujuanUrutan;
        const tambahHari = hariPertama ? selisihHariWIB(hariPertama, t.waktu) : 0;
        const batas = [!t.bisaNaik && "hanya turun", !t.bisaTurun && "hanya naik"].filter(Boolean).join(" · ");
        return (
          <li
            key={t.urutan}
            aria-current={ujung ? "step" : undefined}
            className={`relative grid grid-cols-[56px_20px_minmax(0,1fr)] gap-x-3 px-3 py-3 sm:grid-cols-[64px_24px_minmax(0,1fr)] ${
              dalam ? "bg-accent-soft" : ""
            } ${t.urutan === asalUrutan ? "rounded-t-md" : ""} ${t.urutan === tujuanUrutan ? "rounded-b-md" : ""}`}
          >
            <div className={`flex flex-col items-end text-right ${dalam ? "text-ink" : "text-muted"}`}>
              <time dateTime={t.waktu} className={`angka ${dalam ? "font-medium" : ""}`}>
                {formatJam(t.waktu)}
              </time>
              {tambahHari > 0 && <span className="text-label">+{tambahHari} hari</span>}
              {t.perkiraan && <span className="text-label text-muted">perkiraan</span>}
            </div>

            <div aria-hidden="true" className="relative">
              {i > 0 && <span className={`absolute top-[-12px] left-1/2 h-[24px] -translate-x-1/2 ${atasDisorot ? "w-[3px] bg-accent" : "w-0.5 bg-line"}`} />}
              {i < rute.length - 1 && (
                <span className={`absolute top-[12px] bottom-[-12px] left-1/2 -translate-x-1/2 ${bawahDisorot ? "w-[3px] bg-accent" : "w-0.5 bg-line"}`} />
              )}
              <span
                className={`absolute top-[12px] left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                  ujung === "naik"
                    ? "size-3.5 border-[3px] border-accent bg-ground"
                    : ujung === "turun"
                      ? "size-3.5 border-2 border-ground bg-accent ring-2 ring-accent"
                      : dalam
                        ? "size-2.5 border-2 border-accent bg-ground"
                        : "size-2.5 border-2 border-line-strong bg-ground"
                }`}
              />
            </div>

            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className={dalam ? "font-medium text-ink" : "text-muted"}>{t.nama}</span>
                {ujung && <span className="text-label font-medium text-accent">{ujung === "naik" ? "Naik di sini" : "Turun di sini"}</span>}
              </p>
              <p className="text-kecil text-muted">
                {t.kota} · {LABEL_JENIS_TITIK[t.jenis]}
                {batas && ` · ${batas}`}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
