import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "react-router";
import { PesanForm } from "../../components/auth/BingkaiAuth";
import { FormTolak } from "../../components/admin/FormTolak";
import { Bagian, DaftarPenumpang, RingkasanPerjalanan } from "../../components/pemesanan/BagianDetail";
import { ETiket } from "../../components/pemesanan/ETiket";
import { LihatBukti } from "../../components/pemesanan/LihatBukti";
import { RiwayatStatus } from "../../components/pemesanan/RiwayatStatus";
import { Dialog } from "../../components/ui/Dialog";
import { GagalMuat } from "../../components/ui/GagalMuat";
import { Kartu } from "../../components/ui/Kartu";
import { Kosong } from "../../components/ui/Kosong";
import { LencanaStatus } from "../../components/ui/LencanaStatus";
import { Memuat } from "../../components/ui/Memuat";
import { TautanTombol, Tombol } from "../../components/ui/Tombol";
import { ApiError, apiFetch } from "../../lib/api";
import { formatRupiah, formatWaktuLengkap } from "../../lib/format";
import { LABEL_JENIS_TRANSPORTASI, useJudulHalaman } from "../../lib/label";
import { pesanKonflik } from "../../lib/pesanKonflik";
import { aksiTersedia } from "../../lib/status";
import type { DetailPemesanan } from "../../lib/tipe";
import { useApi } from "../../lib/useApi";

type Dialog = "terima" | "tolak" | "selesai" | null;
type Pesan = { nada: "bahaya" | "info"; teks: string } | null;

/** /admin/pemesanan/:kode. Key per kode: state aksi tidak terbawa ke pemesanan lain. */
export default function DetailPemesananAdmin() {
  const { kode = "" } = useParams();
  return <Isi key={kode} kode={kode} />;
}

function Isi({ kode }: { kode: string }) {
  useJudulHalaman(`Verifikasi ${kode}`);
  const { data: dataApi, memuat, error, muatUlang } = useApi<DetailPemesanan>(`/pemesanan/${encodeURIComponent(kode)}`, { pertahankanData: true });
  const [dataAksi, setDataAksi] = useState<DetailPemesanan | null>(null);
  const data = dataAksi && dataAksi.pemesanan.updatedAt >= (dataApi?.pemesanan.updatedAt ?? "") ? dataAksi : dataApi;
  const [now, setNow] = useState(() => Date.now());
  const [dialog, setDialog] = useState<Dialog>(null);
  const [mengirim, setMengirim] = useState(false);
  const [pesan, setPesan] = useState<Pesan>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  if (error?.status === 404) {
    return (
      <div className="wrap flex flex-col gap-6 py-12">
        <h1 className="text-judul tracking-display">Pemesanan tidak ditemukan</h1>
        <Kosong judul={`Tidak ada pemesanan dengan kode ${kode}`} aksi={<TautanTombol to="/admin/pemesanan">Semua pemesanan</TautanTombol>} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="wrap flex flex-col gap-6 py-12">
        <h1 className="angka text-judul tracking-display">{kode}</h1>
        {error ? <GagalMuat error={error} judul="Pemesanan belum bisa dimuat" onCobaLagi={muatUlang} /> : <Memuat baris={5} label="Memuat pemesanan" />}
      </div>
    );
  }

  const p = data.pemesanan;
  const aksi = aksiTersedia(p, "ADMIN", new Date(now));
  const lewatNaik = p.status === "MENUNGGU_VERIFIKASI" && now >= Date.parse(p.waktuNaik);

  const berhasil = (d: DetailPemesanan, teks: string) => {
    setDialog(null);
    setDataAksi(d);
    setPesan({ nada: "info", teks });
    muatUlang();
  };
  const gagal = (e: unknown) => {
    setDialog(null);
    setDataAksi(null);
    setPesan({ nada: "bahaya", teks: pesanKonflik(e) });
    muatUlang();
  };
  const jalankan = async (jalur: "terima" | "selesai", teks: string) => {
    setMengirim(true);
    try {
      berhasil(await apiFetch<DetailPemesanan>(`/pemesanan/${encodeURIComponent(p.kode)}/${jalur}`, { method: "POST" }), teks);
    } catch (e) {
      gagal(e);
    } finally {
      setMengirim(false);
    }
  };

  let panel: ReactNode;
  switch (p.status) {
    case "MENUNGGU_VERIFIKASI":
      panel = lewatNaik ? (
        <PesanForm nada="bahaya">
          Sudah lewat waktu naik ({formatWaktuLengkap(p.waktuNaik)}): pembayaran tidak bisa diterima lagi, tolak dengan alasan.
        </PesanForm>
      ) : (
        <p className="text-ink">
          Cocokkan bukti dengan total <strong className="angka font-medium">{formatRupiah(p.totalHarga)}</strong>. Terima menerbitkan kode tiket untuk{" "}
          {p.jumlahPenumpang} penumpang; sisa kursi diperiksa ulang saat itu.
        </p>
      );
      break;
    case "MENUNGGU_PEMBAYARAN":
      panel = <p className="text-ink">Penumpang belum mengunggah bukti bayar. Batas bayar {formatWaktuLengkap(p.batasBayar)}.</p>;
      break;
    case "DIKONFIRMASI":
      panel = (
        <p className="text-ink">
          Pembayaran diterima.{" "}
          {aksi.includes("SELESAI")
            ? "Perjalanan sudah lewat waktu turun; tandai selesai."
            : `Bisa ditandai selesai setelah ${formatWaktuLengkap(p.waktuTurun)}.`}
        </p>
      );
      break;
    case "DITOLAK":
      panel = (
        <p className="text-ink">
          Pembayaran ditolak. <span className="text-muted">Alasan:</span> {p.alasanPenolakan ?? "—"}
        </p>
      );
      break;
    case "SELESAI":
      panel = <p className="text-ink">Perjalanan selesai.</p>;
      break;
    case "DIBATALKAN":
      panel = <p className="text-ink">Dibatalkan oleh penumpang.</p>;
      break;
    case "KEDALUWARSA":
      panel = <p className="text-ink">Kedaluwarsa: bukti tidak diunggah sebelum {formatWaktuLengkap(p.batasBayar)}.</p>;
      break;
  }

  return (
    <>
      <section aria-labelledby="judul-pemesanan" className="border-b border-line bg-surface">
        <div className="wrap flex flex-col gap-3 py-6 lg:py-8">
          <TautanTombol to="/admin/pemesanan" varian="sekunder" className="w-fit">
            Semua pemesanan
          </TautanTombol>
          <p className="text-kecil text-muted">
            {LABEL_JENIS_TRANSPORTASI[data.layanan.jenis]} · {data.layanan.operator} · dipesan {formatWaktuLengkap(p.createdAt)}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 id="judul-pemesanan" className="angka text-judul tracking-display text-ink">
              {p.kode}
            </h1>
            <LencanaStatus status={p.status} />
            {memuat && (
              <span role="status" className="text-kecil text-muted">
                Memperbarui…
              </span>
            )}
          </div>
          <p className="text-isi text-ink">
            {data.pemesan.nama} <span className="text-muted">· {data.pemesan.email}</span>
          </p>
        </div>
      </section>

      <div className="wrap grid grid-cols-1 gap-6 py-6 lg:grid-cols-12 lg:py-8">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          {pesan && <PesanForm nada={pesan.nada}>{pesan.teks}</PesanForm>}

          <Kartu className="p-4 sm:p-6">
            <Bagian id="judul-verifikasi" judul="Verifikasi pembayaran">
              {panel}
              {data.adaBukti ? (
                <div className="flex flex-col gap-2">
                  <h3 className="text-kecil font-medium text-ink">
                    Bukti bayar
                    {p.buktiDiunggahPada ? <span className="font-normal text-muted"> · diunggah {formatWaktuLengkap(p.buktiDiunggahPada)}</span> : null}
                  </h3>
                  <LihatBukti kode={p.kode} versi={p.buktiDiunggahPada ?? ""} />
                </div>
              ) : (
                <p className="rounded-md border border-line bg-surface px-4 py-3 text-kecil text-muted">Belum ada bukti bayar.</p>
              )}
              {aksi.length > 0 && (
                <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row">
                  {aksi.includes("TERIMA") && <Tombol onClick={() => setDialog("terima")}>Terima pembayaran</Tombol>}
                  {aksi.includes("TOLAK") && (
                    <Tombol varian={aksi.includes("TERIMA") ? "sekunder" : "bahaya"} onClick={() => setDialog("tolak")}>
                      Tolak…
                    </Tombol>
                  )}
                  {aksi.includes("SELESAI") && <Tombol onClick={() => setDialog("selesai")}>Tandai selesai</Tombol>}
                </div>
              )}
            </Bagian>
          </Kartu>

          {(p.status === "DIKONFIRMASI" || p.status === "SELESAI") && (
            <Kartu className="p-4 sm:p-6">
              <Bagian id="judul-tiket" judul="E-tiket">
                <ETiket penumpang={data.penumpang} />
              </Bagian>
            </Kartu>
          )}

          <Kartu className="p-4 sm:p-6">
            <Bagian id="judul-perjalanan" judul="Perjalanan">
              <RingkasanPerjalanan data={data} />
            </Bagian>
          </Kartu>

          <Kartu className="p-4 sm:p-6">
            <Bagian id="judul-penumpang" judul={`Penumpang (${data.penumpang.length})`}>
              <DaftarPenumpang penumpang={data.penumpang} lengkap />
            </Bagian>
          </Kartu>
        </div>

        <aside className="flex flex-col gap-6 lg:col-span-5">
          <Kartu className="p-4 sm:p-6">
            <Bagian id="judul-bayar" judul="Pembayaran">
              <dl className="angka flex flex-col gap-2 text-isi">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">
                    {p.jumlahPenumpang} × {formatRupiah(p.hargaPerOrang)}
                  </dt>
                  <dd className="text-ink">{formatRupiah(p.totalHarga)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-line pt-2">
                  <dt className="font-medium text-ink">Total</dt>
                  <dd className="text-h2 font-medium text-ink">{formatRupiah(p.totalHarga)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-kecil">
                  <dt className="text-muted">Batas bayar</dt>
                  <dd className="text-ink">{formatWaktuLengkap(p.batasBayar)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-kecil">
                  <dt className="text-muted">Waktu naik</dt>
                  <dd className="text-ink">{formatWaktuLengkap(p.waktuNaik)}</dd>
                </div>
              </dl>
            </Bagian>
          </Kartu>
          <Kartu className="p-4 sm:p-6">
            <Bagian id="judul-riwayat" judul="Riwayat status">
              <RiwayatStatus log={data.log} />
            </Bagian>
          </Kartu>
        </aside>
      </div>

      <Dialog terbuka={dialog === "terima"} judul="Terima pembayaran?" onTutup={() => !mengirim && setDialog(null)}>
        <div className="flex flex-col gap-6">
          <p className="text-ink">
            {p.kode}: {formatRupiah(p.totalHarga)} untuk {p.jumlahPenumpang} penumpang. Status menjadi Dikonfirmasi dan kode tiket terbit.
          </p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Tombol varian="sekunder" onClick={() => setDialog(null)} disabled={mengirim}>
              Batal
            </Tombol>
            <Tombol onClick={() => void jalankan("terima", "Pembayaran diterima. Kode tiket sudah terbit.")} memuat={mengirim}>
              {mengirim ? "Memproses…" : "Ya, terima"}
            </Tombol>
          </div>
        </div>
      </Dialog>
      <Dialog terbuka={dialog === "selesai"} judul="Tandai selesai?" onTutup={() => !mengirim && setDialog(null)}>
        <div className="flex flex-col gap-6">
          <p className="text-ink">{p.kode} ditandai selesai. Biasanya job sistem melakukannya sendiri setelah waktu turun.</p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Tombol varian="sekunder" onClick={() => setDialog(null)} disabled={mengirim}>
              Batal
            </Tombol>
            <Tombol onClick={() => void jalankan("selesai", "Pemesanan ditandai selesai.")} memuat={mengirim}>
              {mengirim ? "Memproses…" : "Ya, tandai selesai"}
            </Tombol>
          </div>
        </div>
      </Dialog>
      <Dialog terbuka={dialog === "tolak"} judul="Tolak pembayaran" onTutup={() => setDialog(null)}>
        {dialog === "tolak" && (
          <FormTolak
            kode={p.kode}
            onBatal={() => setDialog(null)}
            onBerhasil={(d) => berhasil(d, "Pembayaran ditolak. Penumpang melihat alasannya.")}
            onKonflik={(e: ApiError) => gagal(e)}
          />
        )}
      </Dialog>
    </>
  );
}
