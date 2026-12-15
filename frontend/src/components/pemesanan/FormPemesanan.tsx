import { useState, type FormEvent, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { ApiError, apiFetch } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { JUMLAH_PENUMPANG } from "../../lib/cari";
import { formatRupiah } from "../../lib/format";
import { useKirimForm } from "../../lib/formApi";
import { pathMasuk } from "../../lib/kembali";
import { aturJumlahKursi, labelKursi, lepasKursiTerisi, pilihKursi } from "../../lib/kursi";
import type { DenahKursi, DetailPemesanan } from "../../lib/tipe";
import { useApi } from "../../lib/useApi";
import { PesanForm } from "../auth/BingkaiAuth";
import { LihatKursi } from "../kursi/LihatKursi";
import { PilihKursi } from "../kursi/PilihKursi";
import { Field, atributField } from "../ui/Field";
import { FieldJenisKelamin } from "../ui/FieldJenisKelamin";
import { Input } from "../ui/Input";
import { Memuat } from "../ui/Memuat";
import { Pilihan } from "../ui/Pilihan";
import { TautanTombol, Tombol } from "../ui/Tombol";

type Props = {
  perjalananId: number;
  asalTitikId: number;
  tujuanTitikId: number;
  jumlahAwal: number;
  hargaPerOrang: number;
  /** Alasan form tidak bisa dipakai (sudah berangkat, penuh, layanan nonaktif). */
  nonaktif?: string;
  /** true selama segmen baru sedang dimuat: tombol kirim ditahan. */
  sibuk?: boolean;
  onUbahJumlah?: (n: number) => void;
};

type BarisPenumpang = { nama: string; nomorIdentitas: string; jenisKelamin: string };
const KOSONG: BarisPenumpang = { nama: "", nomorIdentitas: "", jenisKelamin: "" };
/** Urutan field sama dengan urutan di layar: kursi semua penumpang (di denah), lalu data tiap penumpang. */
const FIELD = [
  ...[0, 1, 2, 3].map((i) => `penumpang.${i}.kodeKursi`),
  ...[0, 1, 2, 3].flatMap((i) => [`penumpang.${i}.nama`, `penumpang.${i}.nomorIdentitas`, `penumpang.${i}.jenisKelamin`]),
];
const KODE_BENTROK_KURSI = ["KURSI_TIDAK_TERSEDIA", "KURSI_TIDAK_CUKUP"];
const daftarLabel = (kode: string[]) => kode.map((k) => labelKursi(k).teks).join(", ");

function Bingkai({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="judul-pesan" className="flex flex-col gap-6">
      <h2 id="judul-pesan" className="text-h2">
        Pesan tiket
      </h2>
      {children}
    </section>
  );
}

/**
 * Form pemesanan (SPEC §5 POST /pemesanan, §7.2): jumlah penumpang → pilih kursi dari denah → data penumpang.
 * Error per field di bawah input, 409 di atas tombol. 409 kursi: denah dimuat ulang, kursi bentrok dilepas, data penumpang tetap.
 */
export function FormPemesanan(props: Props) {
  const { pengguna } = useAuth();
  // Saat akun berganti, buang data dan denah dari sesi sebelumnya.
  return <FormPerAkun key={pengguna?.id ?? "tamu"} {...props} />;
}

function FormPerAkun({ perjalananId, asalTitikId, tujuanTitikId, jumlahAwal, hargaPerOrang, nonaktif, sibuk = false, onUbahJumlah }: Props) {
  const { pengguna, memuat } = useAuth();
  const lokasi = useLocation();
  const navigasi = useNavigate();
  const [jumlah, setJumlah] = useState(() => Math.min(Math.max(jumlahAwal, 1), 4));
  const [baris, setBaris] = useState<BarisPenumpang[]>([{ ...KOSONG, jenisKelamin: pengguna?.jenisKelamin ?? "" }, KOSONG, KOSONG, KOSONG]);
  const [kursi, setKursi] = useState<(string | null)[]>(() => aturJumlahKursi([], Math.min(Math.max(jumlahAwal, 1), 4)));
  const [aktif, setAktif] = useState(0);
  const [pemberitahuan, setPemberitahuan] = useState<string | null>(null);
  const { errors, pesan, mengirim, kirim, setErrors, hapusError, hapusErrorIsian } = useKirimForm("pesan", FIELD);

  // Denah hanya untuk penumpang yang bisa memesan; ganti segmen → data lama tetap tampil sampai denah baru datang.
  const bisaMemesan = !memuat && pengguna?.role === "PENUMPANG" && !nonaktif;
  // Tamu juga melihat denah (baca saja): endpoint denah publik (SPEC §5).
  const tamu = !memuat && !pengguna && !nonaktif;
  const denah = useApi<DenahKursi>(bisaMemesan || tamu ? `/perjalanan/${perjalananId}/kursi?asal=${asalTitikId}&tujuan=${tujuanTitikId}` : null, {
    pertahankanData: true,
  });
  // Setiap denah baru (ganti segmen, muat ulang setelah 409): lepas kursi pilihan yang kini terisi, dengan pemberitahuan.
  const [denahDiperiksa, setDenahDiperiksa] = useState<DenahKursi | null>(null);
  if (denah.data && denah.data !== denahDiperiksa) {
    setDenahDiperiksa(denah.data);
    const { pilihan, dilepas } = lepasKursiTerisi(kursi, denah.data);
    if (dilepas.length > 0) {
      setKursi(pilihan);
      setAktif(Math.max(0, pilihan.indexOf(null)));
      setPemberitahuan(`${daftarLabel(dilepas)} sudah terisi untuk segmen ini, jadi dilepas dari pilihan Anda. Pilih kursi lain.`);
    }
  }

  if (memuat) {
    return (
      <Bingkai>
        <Memuat baris={1} label="Memeriksa sesi" />
      </Bingkai>
    );
  }
  if (nonaktif) {
    return (
      <Bingkai>
        <p className="rounded-md border border-line bg-surface px-4 py-3 text-ink">{nonaktif}</p>
      </Bingkai>
    );
  }
  if (!pengguna) {
    return (
      <Bingkai>
        <div className="flex flex-col items-start gap-4 rounded-md border border-line bg-surface p-4 sm:p-6">
          <p className="text-ink">
            Masuk sebagai penumpang untuk memilih kursi dan memesan perjalanan ini. Titik naik, titik turun, dan jumlah penumpang yang Anda pilih tetap tersimpan.
          </p>
          <TautanTombol to={pathMasuk(lokasi.pathname + lokasi.search)} panah>
            Masuk untuk memesan
          </TautanTombol>
        </div>
        <LihatKursi data={denah.data} memuat={denah.memuat} error={denah.error} onCobaLagi={denah.muatUlang} jumlah={jumlah} />
      </Bingkai>
    );
  }
  if (pengguna.role === "ADMIN") {
    return (
      <Bingkai>
        <p className="rounded-md border border-line bg-surface px-4 py-3 text-ink">
          Akun admin tidak bisa memesan tiket. Masuk dengan akun penumpang untuk memesan.
        </p>
      </Bingkai>
    );
  }

  const ubahBaris = (i: number, kunci: keyof BarisPenumpang, nilai: string) => setBaris((b) => b.map((r, j) => (j === i ? { ...r, [kunci]: nilai } : r)));
  const ubahJumlah = (n: number) => {
    const baru = aturJumlahKursi(kursi, n);
    setJumlah(n);
    setKursi(baru);
    setAktif(aktif < n && baru[aktif] === null ? aktif : Math.max(0, baru.indexOf(null) >= 0 ? baru.indexOf(null) : Math.min(aktif, n - 1)));
    onUbahJumlah?.(n);
  };
  const tanganiPilihKursi = (kode: string) => {
    const hasil = pilihKursi(kursi, aktif, kode);
    // Error kursi penumpang yang pilihannya berubah ikut hilang.
    hapusError(...hasil.pilihan.flatMap((k, i) => (k !== kursi[i] ? [`penumpang.${i}.kodeKursi`] : [])));
    setKursi(hasil.pilihan);
    setAktif(hasil.aktif);
    setPemberitahuan(null);
  };
  const tanganiKirim = (e: FormEvent) => {
    e.preventDefault();
    const tanpaKursi = kursi.flatMap((k, i) => (k === null ? [i] : []));
    if (tanpaKursi.length > 0) {
      setErrors(Object.fromEntries(tanpaKursi.map((i) => [`penumpang.${i}.kodeKursi`, "Pilih kursi untuk penumpang ini di denah"])));
      setAktif(tanpaKursi[0]!);
      return;
    }
    void kirim(async () => {
      try {
        const hasil = await apiFetch<DetailPemesanan>("/pemesanan", {
          method: "POST",
          body: { perjalananId, asalTitikId, tujuanTitikId, penumpang: baris.slice(0, jumlah).map((b, i) => ({ ...b, kodeKursi: kursi[i] })) },
        });
        navigasi(`/pemesanan/${hasil.pemesanan.kode}`, { state: { baru: true } });
      } catch (err) {
        if (!(err instanceof ApiError) || !err.code || !KODE_BENTROK_KURSI.includes(err.code)) throw err;
        // Kursi diambil orang lain di antara memilih dan memesan: lepas kursi yang bentrok, muat ulang denah,
        // pengguna memilih ulang tanpa kehilangan nama dan nomor identitas.
        const bentrok = Object.keys(err.errors ?? {}).flatMap((k) => {
          const m = /^penumpang\.(\d+)\.kodeKursi$/.exec(k);
          return m ? [Number(m[1])] : [];
        });
        if (bentrok.length > 0) {
          setKursi((p) => p.map((k, i) => (bentrok.includes(i) ? null : k)));
          setAktif(bentrok[0]!);
        }
        setPemberitahuan(`${err.message} Denah sudah dimuat ulang.`);
        denah.muatUlang();
        throw new ApiError(err.status, err.message, err.code);
      }
    });
  };

  return (
    <Bingkai>
      <form noValidate onSubmit={tanganiKirim} onChange={hapusErrorIsian} className="flex flex-col gap-6">
        <Field label="Jumlah penumpang" nama="pesan-jumlah" className="sm:max-w-[240px]">
          <Pilihan
            {...atributField("pesan-jumlah")}
            value={String(jumlah)}
            onChange={(e) => ubahJumlah(Number(e.target.value))}
            opsi={JUMLAH_PENUMPANG.map((n) => ({ nilai: String(n), label: `${n} orang` }))}
          />
        </Field>

        <PilihKursi
          data={denah.data}
          lihatPenanda={pengguna.jenisKelamin === "PEREMPUAN"}
          memuat={denah.memuat}
          error={denah.error}
          onCobaLagi={denah.muatUlang}
          pilihan={kursi}
          aktif={aktif}
          namaPenumpang={baris.slice(0, jumlah).map((b) => b.nama)}
          errors={errors}
          pemberitahuan={pemberitahuan}
          onPilihKursi={tanganiPilihKursi}
          onPilihPenumpang={setAktif}
        />

        {baris.slice(0, jumlah).map((r, i) => {
          const kNama = `penumpang.${i}.nama`;
          const kJenis = `penumpang.${i}.jenisKelamin`;
          const kNomor = `penumpang.${i}.nomorIdentitas`;
          return (
            <fieldset key={i} className="flex flex-col gap-4 rounded-md border border-line p-4">
              <legend className="px-1 text-kecil font-medium text-ink">
                Penumpang {i + 1}
                <span className="font-normal text-muted"> · {kursi[i] ? labelKursi(kursi[i]).teks : "kursi belum dipilih"}</span>
              </legend>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Nama lengkap" nama={`pesan-${kNama}`} error={errors[kNama]}>
                  <Input
                    {...atributField(`pesan-${kNama}`, errors[kNama])}
                    autoComplete={i === 0 ? "name" : "off"}
                    value={r.nama}
                    onChange={(e) => ubahBaris(i, "nama", e.target.value)}
                  />
                </Field>
                <Field label="Nomor identitas" nama={`pesan-${kNomor}`} error={errors[kNomor]} bantuan="NIK atau nomor paspor, 6–20 huruf/angka.">
                  <Input
                    {...atributField(`pesan-${kNomor}`, errors[kNomor], "NIK atau nomor paspor, 6–20 huruf/angka.")}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={r.nomorIdentitas}
                    onChange={(e) => ubahBaris(i, "nomorIdentitas", e.target.value)}
                  />
                </Field>
              </div>
              <FieldJenisKelamin
                nama={`pesan-${kJenis}`}
                nilai={r.jenisKelamin}
                onUbah={(nilai) => ubahBaris(i, "jenisKelamin", nilai)}
                error={errors[kJenis]}
                bantuan="Isi sesuai penumpang yang berangkat. Kursi perempuan akan ditandai merah muda untuk akun perempuan tanpa menampilkan nama."
              />
            </fieldset>
          );
        })}

        <div className="flex flex-col gap-4 border-t border-line pt-4">
          <p className="flex items-baseline justify-between gap-4">
            <span className="text-muted">
              Total {jumlah} × {formatRupiah(hargaPerOrang)}
            </span>
            <span className="angka text-h2 font-medium text-ink">{formatRupiah(hargaPerOrang * jumlah)}</span>
          </p>
          {pesan && <PesanForm nada="bahaya">{pesan}</PesanForm>}
          <p role="status" className="sr-only">
            {mengirim ? "Mengirim pemesanan…" : ""}
          </p>
          <Tombol type="submit" panah lebarPenuh memuat={mengirim} disabled={sibuk || denah.memuat}>
            {mengirim ? "Mengirim…" : "Pesan sekarang"}
          </Tombol>
          <p className="text-kecil text-muted">
            Setelah memesan, transfer sesuai total lalu unggah bukti bayar sebelum batas bayar yang tampil di halaman pemesanan.
          </p>
        </div>
      </form>
    </Bingkai>
  );
}
