import { Link, useSearchParams } from "react-router";
import { AntreanVerifikasi } from "../../components/admin/AntreanVerifikasi";
import { KartuRingkasan } from "../../components/admin/KartuRingkasan";
import { TabelOkupansi } from "../../components/admin/TabelOkupansi";
import { FilterPemesanan } from "../../components/pemesanan/FilterPemesanan";
import { GagalMuat } from "../../components/ui/GagalMuat";
import { LencanaStatus } from "../../components/ui/LencanaStatus";
import { Memuat } from "../../components/ui/Memuat";
import { TautanTombol } from "../../components/ui/Tombol";
import { formatJamDetik, formatRupiah } from "../../lib/format";
import { LABEL_JENIS_TRANSPORTASI, useJudulHalaman } from "../../lib/label";
import { adaFilter, bacaParam, tulisParam, type ParamDaftar } from "../../lib/paramDaftar";
import { LABEL_STATUS } from "../../lib/status";
import type { Dashboard as DataDashboard, JenisTransportasi, Opsi, StatusPemesanan } from "../../lib/tipe";
import { useApi } from "../../lib/useApi";
import { usePolling } from "../../lib/usePolling";

const INTERVAL_MS = 10_000;
const URUTAN_STATUS: StatusPemesanan[] = ["MENUNGGU_PEMBAYARAN", "MENUNGGU_VERIFIKASI", "DIKONFIRMASI", "SELESAI", "DITOLAK", "DIBATALKAN", "KEDALUWARSA"];
const angka = (n: number) => n.toLocaleString("id-ID");

/** Filter dashboard = filter daftar admin tanpa urutan dan halaman (SPEC §5: parameter yang persis sama). */
const hanyaFilter = (p: ParamDaftar): ParamDaftar => ({
  q: p.q,
  status: p.status,
  jenisTransportasi: p.jenisTransportasi,
  tanggalDari: p.tanggalDari,
  tanggalSampai: p.tanggalSampai,
});

export default function Dashboard() {
  useJudulHalaman("Dashboard admin");
  const [sp, setSp] = useSearchParams();
  const filter = hanyaFilter(bacaParam(sp));
  const query = tulisParam(filter).toString();
  const keDaftar = (tambahan: ParamDaftar = {}) =>
    `/admin/pemesanan${(() => {
      const q = tulisParam({ ...filter, ...tambahan }).toString();
      return q ? `?${q}` : "";
    })()}`;
  const { data, memuat, error, errorPolling, muatUlang } = usePolling<DataDashboard>(`/dashboard${query ? `?${query}` : ""}`, INTERVAL_MS);
  const opsi = useApi<Opsi>("/opsi");
  const total = data ? URUTAN_STATUS.reduce((n, s) => n + data.perStatus[s], 0) : 0;

  return (
    <>
      <section aria-labelledby="judul-dashboard" className="border-b border-line bg-surface">
        <div className="wrap flex flex-col gap-4 py-6 sm:flex-row sm:items-end sm:justify-between lg:py-8">
          <div className="flex flex-col gap-1">
            <h1 id="judul-dashboard" className="text-judul tracking-display text-ink">
              Dashboard
            </h1>
            <p className="flex items-start gap-2 text-kecil text-muted">
              <span aria-hidden="true" className={`mt-1.5 size-2 shrink-0 rounded-full ${errorPolling ? "bg-peringatan" : "bg-sukses"}`} />
              {data ? (
                <span>
                  Diperbarui pukul{" "}
                  <time className="angka text-ink" dateTime={data.diperbaruiPada}>
                    {formatJamDetik(data.diperbaruiPada)}
                  </time>{" "}
                  WIB · otomatis tiap 10 detik
                </span>
              ) : (
                <span>Memuat data…</span>
              )}
              {memuat && data && <span className="sr-only">Memperbarui…</span>}
            </p>
          </div>
          <TautanTombol to={keDaftar()} varian="sekunder" className="w-full sm:w-auto">
            Lihat daftar pemesanan
          </TautanTombol>
        </div>
      </section>

      <div className="wrap flex flex-col gap-8 py-6 lg:py-8">
        <FilterPemesanan
          nilai={filter}
          opsi={opsi.data}
          onUbah={(p) => setSp(tulisParam(hanyaFilter(p)))}
          tanpaUrutan
          errors={error?.status === 400 ? error.errors : undefined}
        />

        {errorPolling && (
          <p
            role="status"
            className="flex flex-wrap items-center gap-2 rounded-md border border-peringatan/30 bg-peringatan-soft px-4 py-2 text-kecil text-peringatan"
          >
            Pembaruan otomatis gagal ({errorPolling.message}). Angka di bawah dari pukul {data ? formatJamDetik(data.diperbaruiPada) : "—"}; dicoba lagi tiap 10
            detik.
            <button type="button" onClick={muatUlang} className="font-medium underline underline-offset-4">
              Coba sekarang
            </button>
          </p>
        )}

        {!data && memuat && <Memuat baris={4} label="Memuat dashboard" />}
        {!data && error && (
          <GagalMuat error={error} judul={error.status === 400 ? "Filter tidak bisa diproses" : "Dashboard belum bisa dimuat"} onCobaLagi={muatUlang} />
        )}

        {data && (
          <>
            <section aria-labelledby="judul-ringkasan" className="flex flex-col gap-4">
              <h2 id="judul-ringkasan" className="sr-only">
                Ringkasan
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <KartuRingkasan
                  label="Menunggu verifikasi"
                  nilai={angka(data.antreanVerifikasi.jumlah)}
                  keterangan="Bukti bayar yang perlu diperiksa"
                  penting={data.antreanVerifikasi.jumlah > 0}
                  tautan={{ ke: keDaftar({ status: "MENUNGGU_VERIFIKASI" }), teks: "Periksa antrean" }}
                />
                <KartuRingkasan label="Pendapatan terkonfirmasi" nilai={formatRupiah(data.pendapatanTerkonfirmasi)} keterangan="Dikonfirmasi + selesai" />
                <KartuRingkasan
                  label="Total pemesanan"
                  nilai={angka(total)}
                  keterangan={adaFilter(filter) ? "Sesuai filter" : "Semua status"}
                  tautan={{ ke: keDaftar(), teks: "Lihat daftar" }}
                />
                <KartuRingkasan
                  label="Per jenis transportasi"
                  nilai={
                    <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      {(["KERETA", "BUS"] as JenisTransportasi[]).map((j) => (
                        <span key={j} className="flex items-baseline gap-1.5">
                          {angka(data.perJenis[j])}
                          <span className="text-kecil font-normal tracking-normal text-muted">{LABEL_JENIS_TRANSPORTASI[j]}</span>
                        </span>
                      ))}
                    </span>
                  }
                />
              </div>
            </section>

            <section aria-labelledby="judul-status" className="flex flex-col gap-3">
              <h2 id="judul-status" className="text-h2">
                Jumlah per status
              </h2>
              <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4 xl:grid-cols-7">
                {URUTAN_STATUS.map((s) => (
                  <li key={s} className="bg-ground last:col-span-2 xl:last:col-span-1">
                    <Link
                      to={keDaftar({ status: s })}
                      className="flex h-full flex-col items-start gap-2 p-4 hover:bg-surface"
                      aria-label={`${LABEL_STATUS[s]}: ${data.perStatus[s]} pemesanan, lihat daftar`}
                    >
                      <LencanaStatus status={s} className="max-w-full whitespace-normal!" />
                      <span className="angka text-h2 font-medium text-ink">{angka(data.perStatus[s])}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-6">
              <section aria-labelledby="judul-antrean" className="flex flex-col gap-3 lg:col-span-6">
                <h2 id="judul-antrean" className="text-h2">
                  Antrean verifikasi
                </h2>
                <p className="-mt-1 text-kecil text-muted">Paling lama menunggu di atas.</p>
                <AntreanVerifikasi
                  jumlah={data.antreanVerifikasi.jumlah}
                  tertua={data.antreanVerifikasi.tertua}
                  tautanSemua={keDaftar({ status: "MENUNGGU_VERIFIKASI", sort: "dibuat", order: "asc" })}
                />
              </section>
              <section aria-labelledby="judul-okupansi" className="flex flex-col gap-3 lg:col-span-6">
                <h2 id="judul-okupansi" className="text-h2">
                  Okupansi tertinggi
                </h2>
                <p className="-mt-1 text-kecil text-muted">
                  Perjalanan 7 hari ke depan yang belum berangkat; kursi terisi di segmen terpadat
                  {filter.jenisTransportasi ? `, ${LABEL_JENIS_TRANSPORTASI[filter.jenisTransportasi].toLowerCase()} saja` : ""}.
                </p>
                <TabelOkupansi data={data.okupansiTertinggi} />
              </section>
            </div>
          </>
        )}
      </div>
    </>
  );
}
