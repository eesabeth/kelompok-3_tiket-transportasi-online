import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "react-router";
import { PesanForm } from "../components/auth/BingkaiAuth";
import { Bagian, DaftarPenumpang, RingkasanPerjalanan } from "../components/pemesanan/BagianDetail";
import { ETiket } from "../components/pemesanan/ETiket";
import { LihatBukti } from "../components/pemesanan/LihatBukti";
import { RiwayatStatus } from "../components/pemesanan/RiwayatStatus";
import { UnggahBukti } from "../components/pemesanan/UnggahBukti";
import { Dialog } from "../components/ui/Dialog";
import { GagalMuat } from "../components/ui/GagalMuat";
import { Kartu } from "../components/ui/Kartu";
import { Kosong } from "../components/ui/Kosong";
import { LencanaStatus } from "../components/ui/LencanaStatus";
import { Memuat } from "../components/ui/Memuat";
import { TautanTombol, Tombol } from "../components/ui/Tombol";
import { ApiError, apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatRupiah, formatWaktuLengkap } from "../lib/format";
import { LABEL_JENIS_TRANSPORTASI, useJudulHalaman } from "../lib/label";
import { aksiTersedia } from "../lib/status";
import type { DetailPemesanan as Detail } from "../lib/tipe";
import { useStateNavigasiSekali } from "../lib/stateSekali";
import { useApi } from "../lib/useApi";

const DETIK_SEGAR = 30_000;
const waktuLengkap = formatWaktuLengkap;

function sisaWaktu(batas: string, now: number): string {
  const menit = Math.max(0, Math.ceil((Date.parse(batas) - now) / 60_000));
  if (menit >= 60) return `${Math.floor(menit / 60)} jam ${menit % 60} menit lagi`;
  return `${menit} menit lagi`;
}

/** /pemesanan/:kode (penumpang). Tombol aksi hanya dari aksiTersedia; backend tetap penjaga terakhir (409 → pesan + muat ulang). */
export default function DetailPemesanan() {
  const { kode = "" } = useParams();
  useJudulHalaman(`Pemesanan ${kode}`);
  // Sekali tepat setelah memesan: tidak muncul lagi setelah reload (SPEC §7).
  const baru = useStateNavigasiSekali("baru");
  const { pengguna } = useAuth();
  const { data: dataApi, memuat, error, muatUlang } = useApi<Detail>(`/pemesanan/${encodeURIComponent(kode)}`, { pertahankanData: true });
  // Respons aksi (unggah/batal) langsung dipakai tanpa menunggu GET ulang.
  const [dataAksi, setDataAksi] = useState<Detail | null>(null);
  const data = dataAksi && dataAksi.pemesanan.updatedAt >= (dataApi?.pemesanan.updatedAt ?? "") ? dataAksi : dataApi;
  const [now, setNow] = useState(() => Date.now());
  const [dialogBatal, setDialogBatal] = useState(false);
  const [membatalkan, setMembatalkan] = useState(false);
  const [pesanAksi, setPesanAksi] = useState<{ nada: "bahaya" | "info"; teks: string } | null>(null);

  // Batas bayar dan "sudah berangkat" bergantung pada jam: segarkan tombol tiap 30 detik.
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), DETIK_SEGAR);
    return () => window.clearInterval(t);
  }, []);

  if (error?.status === 404) {
    return (
      <div className="wrap flex flex-col gap-6 py-12">
        <h1 className="text-judul tracking-display">Pemesanan tidak ditemukan</h1>
        <Kosong
          judul={`Kode ${kode} tidak ada di akun Anda`}
          pesan="Periksa kembali kodenya, atau buka daftar pemesanan Anda."
          aksi={<TautanTombol to="/pemesanan">Pemesanan saya</TautanTombol>}
        />
      </div>
    );
  }
  if (error && !data) {
    return (
      <div className="wrap flex flex-col gap-6 py-12">
        <h1 className="text-judul tracking-display">Pemesanan {kode}</h1>
        <GagalMuat error={error} judul="Pemesanan belum bisa dimuat" onCobaLagi={muatUlang} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="wrap flex flex-col gap-6 py-12">
        <h1 className="text-judul tracking-display">Pemesanan {kode}</h1>
        <Memuat baris={5} label="Memuat pemesanan" />
      </div>
    );
  }

  const p = data.pemesanan;
  const aksi = pengguna ? aksiTersedia(p, pengguna.role, new Date(now)) : [];
  const bisaUnggah = aksi.includes("UNGGAH_BUKTI");
  const bisaBatal = aksi.includes("BATALKAN");

  const setelahAksi = (d: Detail, teks: string) => {
    setDataAksi(d);
    setPesanAksi({ nada: "info", teks });
    muatUlang();
  };
  const batalkan = async () => {
    setMembatalkan(true);
    try {
      const d = await apiFetch<Detail>(`/pemesanan/${encodeURIComponent(p.kode)}/batalkan`, { method: "POST" });
      setDialogBatal(false);
      setelahAksi(d, "Pemesanan dibatalkan. Kursinya sudah dilepas.");
    } catch (e) {
      setDialogBatal(false);
      setPesanAksi({ nada: "bahaya", teks: e instanceof ApiError ? e.message : "Pembatalan gagal. Coba lagi." });
      setDataAksi(null);
      muatUlang();
    } finally {
      setMembatalkan(false);
    }
  };

  let panelStatus: ReactNode;
  switch (p.status) {
    case "MENUNGGU_PEMBAYARAN":
      panelStatus = bisaUnggah ? (
        <>
          <div className="flex flex-col gap-1">
            <p className="text-ink">
              Transfer <strong className="angka font-medium">{formatRupiah(p.totalHarga)}</strong>, lalu unggah bukti transfernya sebelum{" "}
              <strong className="angka font-medium">{waktuLengkap(p.batasBayar)}</strong>.
            </p>
            <p className="angka text-kecil text-muted" aria-live="polite">
              Sisa waktu: {sisaWaktu(p.batasBayar, now)}. Lewat dari itu pemesanan kedaluwarsa dan kursinya dilepas.
            </p>
          </div>
          <UnggahBukti kode={p.kode} onBerhasil={(d) => setelahAksi(d, "Bukti bayar terkirim. Admin akan memeriksanya.")} />
        </>
      ) : (
        <p className="text-ink">Batas bayar ({waktuLengkap(p.batasBayar)}) sudah lewat. Pemesanan akan ditandai kedaluwarsa oleh sistem.</p>
      );
      break;
    case "MENUNGGU_VERIFIKASI":
      panelStatus = (
        <p className="text-ink">
          Bukti bayar diunggah {p.buktiDiunggahPada ? waktuLengkap(p.buktiDiunggahPada) : ""}. Admin sedang memeriksanya; e-tiket terbit setelah pembayaran
          diterima.
        </p>
      );
      break;
    case "DIKONFIRMASI":
    case "SELESAI":
      panelStatus = (
        <>
          <p className="text-ink">
            {p.status === "DIKONFIRMASI"
              ? "Pembayaran diterima. Tunjukkan kode e-tiket dan kartu identitas yang sama saat naik."
              : "Perjalanan ini sudah selesai. E-tiket tetap tersimpan di sini."}
          </p>
          <ETiket penumpang={data.penumpang} />
        </>
      );
      break;
    case "DITOLAK":
      panelStatus = (
        <div className="flex flex-col gap-2">
          <p className="text-ink">Pembayaran ditolak admin, jadi kursinya dilepas. Buat pemesanan baru kalau masih ingin berangkat.</p>
          {p.alasanPenolakan && (
            <p className="rounded-md border border-line bg-surface px-4 py-3 text-ink">
              <span className="text-kecil text-muted">Alasan: </span>
              {p.alasanPenolakan}
            </p>
          )}
        </div>
      );
      break;
    case "DIBATALKAN":
      panelStatus = <p className="text-ink">Pemesanan ini dibatalkan dan kursinya sudah dilepas.</p>;
      break;
    case "KEDALUWARSA":
      panelStatus = (
        <p className="text-ink">Bukti bayar tidak diunggah sebelum {waktuLengkap(p.batasBayar)}, jadi pemesanan kedaluwarsa dan kursinya dilepas.</p>
      );
      break;
  }

  return (
    <>
      <section aria-labelledby="judul-pemesanan" className="border-b border-line bg-surface">
        <div className="wrap flex flex-col gap-3 py-6 lg:py-8">
          <TautanTombol to="/pemesanan" varian="sekunder" className="w-fit">
            Pemesanan saya
          </TautanTombol>
          <p className="text-kecil text-muted">
            {LABEL_JENIS_TRANSPORTASI[data.layanan.jenis]} · {data.layanan.operator} · dipesan {waktuLengkap(p.createdAt)}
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
        </div>
      </section>

      <div className="wrap grid grid-cols-1 gap-6 py-6 lg:grid-cols-12 lg:py-8">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          {baru && !pesanAksi && p.status === "MENUNGGU_PEMBAYARAN" && <PesanForm nada="info">Pemesanan berhasil dibuat. Kursi Anda ditahan sampai batas bayar.</PesanForm>}
          {pesanAksi && <PesanForm nada={pesanAksi.nada}>{pesanAksi.teks}</PesanForm>}

          <Kartu className="p-4 sm:p-6">
            <Bagian id="judul-status" judul="Status">
              {panelStatus}
              {data.adaBukti && (
                <div className="flex flex-col gap-2 border-t border-line pt-4">
                  <h3 className="text-kecil font-medium text-ink">Bukti bayar</h3>
                  <LihatBukti kode={p.kode} versi={p.buktiDiunggahPada ?? ""} />
                </div>
              )}
            </Bagian>
          </Kartu>

          <Kartu className="p-4 sm:p-6">
            <Bagian id="judul-perjalanan" judul="Perjalanan">
              <RingkasanPerjalanan data={data} />
            </Bagian>
          </Kartu>

          <Kartu className="p-4 sm:p-6">
            <Bagian id="judul-penumpang" judul={`Penumpang (${data.penumpang.length})`}>
              <DaftarPenumpang penumpang={data.penumpang} />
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
                {p.status === "MENUNGGU_PEMBAYARAN" && (
                  <div className="flex justify-between gap-4 text-kecil">
                    <dt className="text-muted">Batas bayar</dt>
                    <dd className="text-ink">{waktuLengkap(p.batasBayar)}</dd>
                  </div>
                )}
              </dl>
              {bisaBatal && (
                <Tombol varian="bahaya" onClick={() => setDialogBatal(true)} className="sm:w-fit">
                  Batalkan pemesanan
                </Tombol>
              )}
            </Bagian>
          </Kartu>

          <Kartu className="p-4 sm:p-6">
            <Bagian id="judul-riwayat" judul="Riwayat status">
              <RiwayatStatus log={data.log} />
            </Bagian>
          </Kartu>
        </aside>
      </div>

      <Dialog terbuka={dialogBatal} judul="Batalkan pemesanan?" onTutup={() => !membatalkan && setDialogBatal(false)}>
        <div className="flex flex-col gap-6">
          <p className="text-ink">
            {p.status === "DIKONFIRMASI"
              ? `E-tiket ${p.jumlahPenumpang} penumpang tidak berlaku lagi dan kursinya dilepas.`
              : `Pemesanan ${p.kode} dibatalkan dan kursinya dilepas.`}{" "}
            Pembatalan tidak bisa diurungkan.
          </p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Tombol varian="sekunder" onClick={() => setDialogBatal(false)} disabled={membatalkan}>
              Tidak jadi
            </Tombol>
            <Tombol varian="bahaya" onClick={() => void batalkan()} memuat={membatalkan}>
              {membatalkan ? "Membatalkan…" : "Ya, batalkan"}
            </Tombol>
          </div>
        </div>
      </Dialog>
    </>
  );
}
