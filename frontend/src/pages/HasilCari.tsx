import { useSearchParams } from "react-router";
import { FilterHasil } from "../components/pencarian/FilterHasil";
import { KartuPerjalanan } from "../components/pencarian/KartuPerjalanan";
import { GagalMuat } from "../components/ui/GagalMuat";
import { Ikon } from "../components/ui/Ikon";
import { Kosong } from "../components/ui/Kosong";
import { Memuat } from "../components/ui/Memuat";
import { TautanTombol, Tombol } from "../components/ui/Tombol";
import { bacaFilterHasil, bacaQueryCari, keQueryCari, pathCariPerjalanan, type FilterHasil as NilaiFilter, type NilaiCari } from "../lib/cari";
import { formatTanggalKalender } from "../lib/format";
import { LABEL_JENIS_TRANSPORTASI, useJudulHalaman } from "../lib/label";
import type { HasilCari as Hasil, Opsi } from "../lib/tipe";
import { useApi } from "../lib/useApi";

export default function HasilCari() {
  const [params, setParams] = useSearchParams();
  const cari = bacaQueryCari(params);
  const filter = bacaFilterHasil(params);
  const nilai: NilaiCari | null =
    cari.asal && cari.tujuan && cari.tanggal
      ? { jenisTransportasi: "KERETA", jumlah: 1, ...cari, asal: cari.asal, tujuan: cari.tujuan, tanggal: cari.tanggal }
      : null;

  const hasil = useApi<Hasil[]>(nilai ? pathCariPerjalanan(nilai, filter) : null);
  const opsi = useApi<Opsi>("/opsi");
  useJudulHalaman(nilai ? `${nilai.asal.label} ke ${nilai.tujuan.label}` : "Hasil pencarian");

  /** Filter baru = entri riwayat baru, jadi tombol back memulihkan filter sebelumnya. */
  const ubahFilter = (f: NilaiFilter) => {
    const p = new URLSearchParams(params);
    p.set("sort", f.sort);
    p.set("order", f.order);
    if (f.kelas) p.set("kelas", f.kelas);
    else p.delete("kelas");
    setParams(p);
  };

  if (!nilai) {
    return (
      <div className="wrap py-12">
        <h1 className="mb-6 text-judul">Hasil pencarian</h1>
        <Kosong
          judul="Pencarian belum lengkap"
          pesan="Isi asal, tujuan, dan tanggal berangkat di Beranda untuk melihat perjalanan."
          aksi={
            <TautanTombol to="/" panah>
              Cari perjalanan
            </TautanTombol>
          }
        />
      </div>
    );
  }

  const tautanUbah = `/?${keQueryCari(nilai)}`;
  const tautanDetail = (h: Hasil) =>
    `/perjalanan/${h.perjalananId}?${new URLSearchParams({ asal: String(h.asal.titikId), tujuan: String(h.tujuan.titikId), jumlah: String(nilai.jumlah) })}`;
  const adaPerkiraan = hasil.data?.some((h) => h.asal.perkiraan || h.tujuan.perkiraan) ?? false;

  return (
    <>
      <section aria-labelledby="judul-hasil" className="border-b border-line bg-surface">
        <div className="wrap flex flex-col gap-4 py-6 sm:flex-row sm:items-end sm:justify-between lg:py-8">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="flex items-center gap-2 text-kecil text-muted">
              <Ikon nama={nilai.jenisTransportasi === "KERETA" ? "kereta" : "bus"} ukuran={16} />
              {LABEL_JENIS_TRANSPORTASI[nilai.jenisTransportasi]}
            </p>
            <h1 id="judul-hasil" className="flex flex-wrap items-baseline gap-x-3 text-judul tracking-display text-ink">
              <span>{nilai.asal.label}</span>
              <span aria-hidden="true" className="text-muted">
                →
              </span>
              <span className="sr-only">ke</span>
              <span>{nilai.tujuan.label}</span>
            </h1>
            <p className="text-isi text-ink">
              {formatTanggalKalender(nilai.tanggal)} · {nilai.jumlah} penumpang
            </p>
          </div>
          <TautanTombol to={tautanUbah} varian="sekunder" className="w-full sm:w-auto">
            Ubah pencarian
          </TautanTombol>
        </div>
      </section>

      <div className="wrap grid grid-cols-1 gap-6 py-6 lg:grid-cols-12 lg:py-8">
        <aside className="lg:col-span-3">
          <FilterHasil kelasTersedia={opsi.data?.kelas[nilai.jenisTransportasi] ?? []} memuatKelas={opsi.memuat} nilai={filter} onUbah={ubahFilter} />
        </aside>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-9" aria-live="polite" aria-busy={hasil.memuat}>
          {hasil.memuat && <Memuat baris={4} label="Mencari perjalanan" />}

          {hasil.error && (
            <GagalMuat
              error={hasil.error}
              judul={hasil.error.status === 400 ? "Pencarian tidak bisa diproses" : "Hasil belum bisa dimuat"}
              onCobaLagi={hasil.muatUlang}
            />
          )}

          {hasil.data && hasil.data.length === 0 && (
            <Kosong
              judul="Tidak ada perjalanan pada tanggal ini"
              pesan={
                filter.kelas
                  ? `Tidak ada perjalanan kelas ${filter.kelas} dari ${nilai.asal.label} ke ${nilai.tujuan.label} pada ${formatTanggalKalender(nilai.tanggal)}.`
                  : `Belum ada ${LABEL_JENIS_TRANSPORTASI[nilai.jenisTransportasi].toLowerCase()} dari ${nilai.asal.label} ke ${nilai.tujuan.label} pada ${formatTanggalKalender(nilai.tanggal)}. Coba tanggal lain atau jenis transportasi lain.`
              }
              aksi={
                filter.kelas ? (
                  <Tombol varian="sekunder" onClick={() => ubahFilter({ ...filter, kelas: undefined })}>
                    Tampilkan semua kelas
                  </Tombol>
                ) : (
                  <TautanTombol to={tautanUbah} varian="sekunder">
                    Ubah pencarian
                  </TautanTombol>
                )
              }
            />
          )}

          {hasil.data && hasil.data.length > 0 && (
            <>
              <p className="text-kecil text-muted">
                <span className="angka font-medium text-ink">{hasil.data.length} perjalanan</span>
                {adaPerkiraan && " · jam bertanda “perkiraan” dihitung dari jadwal relasi penuh"}
              </p>
              <ul className="flex flex-col gap-4">
                {hasil.data.map((h) => (
                  <li key={h.perjalananId}>
                    <KartuPerjalanan hasil={h} jumlah={nilai.jumlah} tautan={tautanDetail(h)} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </>
  );
}
