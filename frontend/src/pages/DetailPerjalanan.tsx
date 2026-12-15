import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { FormPemesanan } from "../components/pemesanan/FormPemesanan";
import { PetaRute } from "../components/peta/PetaMalas";
import { PilihTitik } from "../components/perjalanan/PilihTitik";
import { RentangWaktu } from "../components/perjalanan/RentangWaktu";
import { TimelineRute } from "../components/perjalanan/TimelineRute";
import { GagalMuat } from "../components/ui/GagalMuat";
import { Ikon } from "../components/ui/Ikon";
import { Kartu } from "../components/ui/Kartu";
import { Kosong } from "../components/ui/Kosong";
import { Lencana } from "../components/ui/LencanaStatus";
import { Memuat } from "../components/ui/Memuat";
import { TautanTombol } from "../components/ui/Tombol";
import { formatRupiah, formatTanggal } from "../lib/format";
import { LABEL_JENIS_TRANSPORTASI, useJudulHalaman } from "../lib/label";
import type { DetailPerjalanan as Detail } from "../lib/tipe";
import { useApi } from "../lib/useApi";

const KURSI_SEDIKIT = 5;

export default function DetailPerjalanan() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const lokasi = useLocation();
  const navigasi = useNavigate();
  const q = new URLSearchParams();
  for (const k of ["asal", "tujuan"]) {
    const v = params.get(k);
    if (v) q.set(k, v);
  }
  const path = `/perjalanan/${encodeURIComponent(id ?? "")}${q.size ? `?${q}` : ""}`;
  // Ganti titik naik/turun: data lama tetap tampil sampai data segmen baru datang (tanpa kedip skeleton).
  const { data, memuat, error, muatUlang } = useApi<Detail>(path, { pertahankanData: true });
  useJudulHalaman(data ? `${data.layanan.nama} ${data.perjalanan.kelas}` : "Detail perjalanan");

  const ubahTitik = (asal: number, tujuan: number) => {
    const p = new URLSearchParams(params);
    p.set("asal", String(asal));
    p.set("tujuan", String(tujuan));
    setParams(p);
  };
  const bisaKembali = lokasi.key !== "default";
  const jumlahUrl = Number(params.get("jumlah"));
  const jumlahAwal = jumlahUrl >= 1 && jumlahUrl <= 4 ? Math.trunc(jumlahUrl) : 1;
  /** Jumlah penumpang disimpan di URL (replace: bukan langkah riwayat baru), supaya ikut ke ?kembali= saat harus masuk dulu. */
  const ubahJumlah = (n: number) => {
    const p = new URLSearchParams(params);
    p.set("jumlah", String(n));
    setParams(p, { replace: true });
  };

  if (error) {
    return (
      <div className="wrap flex flex-col gap-6 py-12">
        {error.status === 404 ? (
          <>
            <h1 className="text-judul tracking-display">Perjalanan tidak ditemukan</h1>
            <Kosong
              judul="Perjalanan ini tidak ada"
              pesan="Tautan mungkin salah atau perjalanan sudah dihapus. Cari perjalanan lain dari Beranda."
              aksi={
                <TautanTombol to="/" panah>
                  Cari perjalanan
                </TautanTombol>
              }
            />
          </>
        ) : (
          <>
            <h1 className="text-judul tracking-display">Detail perjalanan</h1>
            <GagalMuat
              error={error}
              judul={error.status === 400 ? "Titik naik atau turun tidak valid" : "Detail perjalanan belum bisa dimuat"}
              onCobaLagi={muatUlang}
            />
            {error.status === 400 && (
              <div>
                <TautanTombol to={`/perjalanan/${id}`} varian="sekunder">
                  Tampilkan seluruh rute
                </TautanTombol>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="wrap py-12">
        <Memuat baris={3} label="Memuat detail perjalanan" />
      </div>
    );
  }

  const { perjalanan, layanan, rute, segmen } = data;
  const titikPeta = rute.map((t) => ({ urutan: t.urutan, nama: t.nama, lat: t.lat, lng: t.lng, geometriKeBerikutnya: t.geometriKeBerikutnya }));
  const lencanaKursi = data.sudahBerangkat ? (
    <Lencana nada="netral">Sudah berangkat</Lencana>
  ) : data.sisaKursi === 0 ? (
    <Lencana nada="bahaya">Penuh</Lencana>
  ) : (
    <Lencana nada={data.sisaKursi <= KURSI_SEDIKIT ? "peringatan" : "netral"}>Sisa {data.sisaKursi} kursi</Lencana>
  );

  return (
    <>
      <section aria-labelledby="judul-perjalanan" className="border-b border-line bg-surface">
        <div className="wrap flex flex-col gap-3 py-6 lg:py-8">
          {bisaKembali && (
            <div>
              <button type="button" onClick={() => navigasi(-1)} className="tautan inline-flex min-h-11 items-center gap-2 text-kecil font-medium text-ink">
                <Ikon nama="panahKiri" ukuran={16} />
                Kembali
              </button>
            </div>
          )}
          <p className="flex items-center gap-2 text-kecil text-muted">
            <Ikon nama={layanan.jenis === "KERETA" ? "kereta" : "bus"} ukuran={16} />
            {LABEL_JENIS_TRANSPORTASI[layanan.jenis]} · {layanan.operator}
          </p>
          <h1 id="judul-perjalanan" className="text-judul tracking-display text-ink">
            {layanan.nama}
          </h1>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-isi text-ink">
            <span>{perjalanan.kelas}</span>
            <span aria-hidden="true">·</span>
            <span>{formatTanggal(segmen.asal.waktu)}</span>
            {perjalanan.sumberJadwal === "SIMULASI" && <span className="text-kecil text-muted">· jadwal simulasi</span>}
            {!layanan.aktif && <Lencana nada="netral">Layanan nonaktif</Lencana>}
          </p>
        </div>
      </section>

      <div className="wrap grid grid-cols-1 gap-6 py-6 lg:grid-cols-12 lg:gap-y-8 lg:py-8">
        <Kartu className="flex flex-col gap-6 p-4 sm:p-6 lg:col-span-7 lg:col-start-1">
          <section aria-labelledby="judul-segmen" className="flex flex-col gap-6">
            <div className="flex items-center justify-between gap-3">
              <h2 id="judul-segmen" className="text-h2">
                Perjalanan Anda
              </h2>
              <p role="status" className="text-kecil text-muted">
                {memuat ? "Memperbarui…" : ""}
              </p>
            </div>
            <PilihTitik rute={rute} asalUrutan={segmen.asal.urutan} tujuanUrutan={segmen.tujuan.urutan} onUbah={ubahTitik} nonaktif={memuat} />
            <RentangWaktu asal={segmen.asal} tujuan={segmen.tujuan} durasiMenit={segmen.durasiMenit} />
            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-line pt-4">
              <p className="angka text-h2 font-medium text-ink">
                {formatRupiah(data.hargaPerOrang)}
                <span className="text-kecil font-normal text-muted"> /orang</span>
              </p>
              {lencanaKursi}
            </div>
          </section>
        </Kartu>

        <section aria-labelledby="judul-peta" className="lg:col-span-5 lg:col-start-8 lg:row-span-3 lg:row-start-1">
          <div className="flex flex-col gap-3 lg:sticky lg:top-6">
            <h2 id="judul-peta" className="text-h2">
              Peta rute
            </h2>
            <PetaRute titik={titikPeta} asalUrutan={segmen.asal.urutan} tujuanUrutan={segmen.tujuan.urutan} judul={`rute ${layanan.nama}`} />
            {titikPeta.filter((t) => t.lat !== null && t.lng !== null).length < 2 && (
              <p className="text-kecil text-muted">Peta tidak ditampilkan: titik di rute ini belum punya cukup koordinat. Urutan titik ada di daftar rute.</p>
            )}
          </div>
        </section>

        <section aria-labelledby="judul-rute" className="flex flex-col gap-4 lg:col-span-7 lg:col-start-1">
          <div className="flex flex-col gap-1">
            <h2 id="judul-rute" className="text-h2">
              Rute lengkap
            </h2>
            <p className="text-kecil text-muted">
              {rute.length} titik · {rute[0]?.nama} – {rute.at(-1)?.nama}. Jam selain titik awal dan akhir layanan adalah perkiraan.
            </p>
          </div>
          <TimelineRute rute={rute} asalUrutan={segmen.asal.urutan} tujuanUrutan={segmen.tujuan.urutan} />
        </section>

        <Kartu className="p-4 sm:p-6 lg:col-span-7 lg:col-start-1">
          <FormPemesanan
            perjalananId={perjalanan.id}
            asalTitikId={segmen.asal.titikId}
            tujuanTitikId={segmen.tujuan.titikId}
            jumlahAwal={jumlahAwal}
            hargaPerOrang={data.hargaPerOrang}
            sibuk={memuat}
            onUbahJumlah={ubahJumlah}
            nonaktif={
              data.sudahBerangkat
                ? "Perjalanan ini sudah berangkat dari titik naik yang dipilih, jadi tidak bisa dipesan."
                : !layanan.aktif
                  ? "Layanan ini sedang tidak aktif, jadi tidak bisa dipesan."
                  : data.sisaKursi === 0
                    ? "Kursi untuk segmen ini sudah penuh. Coba titik naik/turun lain atau perjalanan lain."
                    : undefined
            }
          />
        </Kartu>
      </div>
    </>
  );
}
