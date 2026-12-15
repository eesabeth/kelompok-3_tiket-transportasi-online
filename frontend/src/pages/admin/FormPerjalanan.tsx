import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ComboboxLayanan } from "../../components/admin/ComboboxLayanan";
import { DialogHapus } from "../../components/admin/DialogHapus";
import { KepalaForm } from "../../components/admin/KepalaForm";
import { PesanForm } from "../../components/auth/BingkaiAuth";
import { Field, atributField } from "../../components/ui/Field";
import { GagalMuat } from "../../components/ui/GagalMuat";
import { Input } from "../../components/ui/Input";
import { Kartu } from "../../components/ui/Kartu";
import { Kosong } from "../../components/ui/Kosong";
import { Memuat } from "../../components/ui/Memuat";
import { Pilihan } from "../../components/ui/Pilihan";
import { TautanTombol, Tombol } from "../../components/ui/Tombol";
import { ApiError, apiFetch } from "../../lib/api";
import { useKirimForm } from "../../lib/formApi";
import { formatDurasi, formatJam, formatRupiah, formatTanggal, hariIniWIB, isoWIB, pisahWaktuWIB, tambahHariTanggal } from "../../lib/format";
import { LABEL_SUMBER_DATA, useJudulHalaman } from "../../lib/label";
import { pesanKonflik } from "../../lib/pesanKonflik";
import type { JenisTransportasi, Opsi, SumberData } from "../../lib/tipe";
import { useApi } from "../../lib/useApi";

type DetailPublik = {
  perjalanan: { id: number; kelas: string; waktuBerangkat: string; durasiMenit: number; kapasitas: number; hargaPenuh: number; sumberJadwal: SumberData };
  layanan: { id: number; nama: string; jenis: JenisTransportasi; aktif: boolean };
};
type LayananKelas = { id: number; nama: string; jenis: JenisTransportasi; kelasTersedia: string[]; aktif: boolean };
type Isian = {
  layanan: { id: number; nama: string } | null;
  kelas: string;
  tanggal: string;
  jam: string;
  durasiMenit: string;
  hargaPenuh: string;
  sumberJadwal: string;
};

const FIELD = ["layananId", "kelas", "waktuBerangkat", "durasiMenit", "hargaPenuh", "sumberJadwal"];
const FIELD_API: Record<keyof Isian, string> = {
  layanan: "layananId",
  kelas: "kelas",
  tanggal: "waktuBerangkat",
  jam: "waktuBerangkat",
  durasiMenit: "durasiMenit",
  hargaPenuh: "hargaPenuh",
  sumberJadwal: "sumberJadwal",
};
const BANTUAN_WAKTU = "WIB (Asia/Jakarta), apa pun zona waktu perangkat Anda.";

const kosong = (): Isian => ({
  layanan: null,
  kelas: "",
  tanggal: tambahHariTanggal(hariIniWIB(), 1),
  jam: "08:00",
  durasiMenit: "",
  hargaPenuh: "",
  sumberJadwal: "SIMULASI",
});
const dariData = (d: DetailPublik): Isian => {
  const { tanggal, jam } = pisahWaktuWIB(d.perjalanan.waktuBerangkat);
  return {
    layanan: { id: d.layanan.id, nama: d.layanan.nama },
    kelas: d.perjalanan.kelas,
    tanggal,
    jam,
    durasiMenit: String(d.perjalanan.durasiMenit),
    hargaPenuh: String(d.perjalanan.hargaPenuh),
    sumberJadwal: d.perjalanan.sumberJadwal,
  };
};
const bulat = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s.trim()) : s.trim() === "" ? undefined : NaN);

/** /admin/perjalanan/baru dan /admin/perjalanan/:id. Waktu diisi dalam WIB dan dikirim sebagai ISO +07:00 (keputusan #22). */
export default function FormPerjalanan() {
  const { id } = useParams();
  return <Isi key={id ?? "baru"} id={id} />;
}

function Isi({ id }: { id?: string }) {
  const ubahMode = id !== undefined;
  useJudulHalaman(ubahMode ? "Ubah perjalanan" : "Tambah perjalanan");
  const navigate = useNavigate();
  const lama = useApi<DetailPublik>(ubahMode ? `/perjalanan/${encodeURIComponent(id)}` : null);
  const opsi = useApi<Opsi>("/opsi");
  const [isian, setIsian] = useState<Isian>(kosong);
  const [terisi, setTerisi] = useState(!ubahMode);
  const [hapus, setHapus] = useState(false);
  const layanan = useApi<LayananKelas>(isian.layanan ? `/layanan/${isian.layanan.id}` : null, { pertahankanData: true });
  const { errors, pesan, mengirim, kirim, setErrors, setPesan, hapusError } = useKirimForm("perjalanan", FIELD);

  if (lama.data && !terisi) {
    setTerisi(true);
    setIsian(dariData(lama.data));
  }
  // Mengubah isian menghapus error field API-nya (layanan → layananId, tanggal/jam → waktuBerangkat).
  const set = <K extends keyof Isian>(k: K, v: Isian[K]) => {
    hapusError(FIELD_API[k]);
    setIsian((s) => ({ ...s, [k]: v }));
  };
  const kelasTersedia = layanan.data && layanan.data.id === isian.layanan?.id ? layanan.data.kelasTersedia : [];
  // Satu kelas saja → langsung terpilih; kelas lama yang tidak ada di layanan baru → kosongkan.
  if (kelasTersedia.length > 0 && !kelasTersedia.includes(isian.kelas)) {
    const pengganti = kelasTersedia.length === 1 ? kelasTersedia[0] : "";
    if (pengganti !== isian.kelas) set("kelas", pengganti);
  }

  const simpan = (e: FormEvent) => {
    e.preventDefault();
    const durasi = bulat(isian.durasiMenit);
    const harga = bulat(isian.hargaPenuh.replace(/\./g, ""));
    const salah: Record<string, string> = {};
    if (Number.isNaN(durasi)) salah.durasiMenit = "Durasi harus bilangan bulat menit";
    if (Number.isNaN(harga)) salah.hargaPenuh = "Harga harus angka rupiah tanpa koma, mis. 450000";
    if (!isian.tanggal || !isian.jam) salah.waktuBerangkat = "Tanggal dan jam berangkat wajib diisi";
    if (Object.keys(salah).length) return setErrors(salah);
    const body = {
      layananId: isian.layanan?.id ?? 0,
      kelas: isian.kelas,
      waktuBerangkat: isoWIB(isian.tanggal, isian.jam),
      durasiMenit: durasi,
      hargaPenuh: harga,
      sumberJadwal: isian.sumberJadwal,
    };
    void kirim(async () => {
      try {
        const p = await apiFetch<{ id: number }>(ubahMode ? `/perjalanan/${id}` : "/perjalanan", { method: ubahMode ? "PUT" : "POST", body });
        navigate("/admin/perjalanan", {
          state: {
            pesan: `Perjalanan ${isian.layanan?.nama} ${formatTanggal(body.waktuBerangkat)}, ${formatJam(body.waktuBerangkat)} WIB ${ubahMode ? "diperbarui" : `ditambahkan (id ${p.id})`}.`,
          },
        });
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          setPesan(pesanKonflik(err));
          return;
        }
        throw err;
      }
    });
  };

  const kembali = { ke: "/admin/perjalanan", teks: "Semua perjalanan" };
  if (ubahMode && lama.error?.status === 404) {
    return (
      <>
        <KepalaForm kembali={kembali} judul="Perjalanan tidak ditemukan" />
        <div className="wrap py-8">
          <Kosong judul={`Tidak ada perjalanan dengan id ${id}`} aksi={<TautanTombol to="/admin/perjalanan">Semua perjalanan</TautanTombol>} />
        </div>
      </>
    );
  }
  if (!terisi) {
    return (
      <>
        <KepalaForm kembali={kembali} judul="Ubah perjalanan" />
        <div className="wrap py-8">
          {lama.error ? (
            <GagalMuat error={lama.error} judul="Perjalanan belum bisa dimuat" onCobaLagi={lama.muatUlang} />
          ) : (
            <Memuat baris={5} label="Memuat perjalanan" />
          )}
        </div>
      </>
    );
  }

  const durasi = bulat(isian.durasiMenit);
  const tiba =
    isian.tanggal && isian.jam && typeof durasi === "number" && durasi > 0
      ? new Date(Date.parse(isoWIB(isian.tanggal, isian.jam)) + durasi * 60_000).toISOString()
      : null;
  const harga = bulat(isian.hargaPenuh.replace(/\./g, ""));
  const errWaktu = errors.waktuBerangkat;
  const bantuanDurasi = tiba ? `${formatDurasi(durasi as number)} · tiba ${formatTanggal(tiba)}, ${formatJam(tiba)} WIB` : "1 sampai 4320 menit";
  const bantuanHarga =
    typeof harga === "number" && !Number.isNaN(harga) ? `${formatRupiah(harga)} untuk rute penuh; segmen lebih pendek dihitung proporsional.` : "Harga asal–tujuan penuh.";

  return (
    <>
      <KepalaForm
        kembali={kembali}
        judul={ubahMode ? `${lama.data?.layanan.nama ?? "Perjalanan"} #${id}` : "Tambah perjalanan"}
        keterangan={
          ubahMode ? (
            <>
              Setelah ada pemesanan, hanya harga dan sumber jadwal yang bisa diubah.{" "}
              <Link to={`/perjalanan/${id}`} className="font-medium text-accent underline-offset-4 hover:underline">
                Lihat halaman publik
              </Link>
            </>
          ) : (
            "Jadwal baru langsung muncul di pencarian penumpang bila layanannya aktif."
          )
        }
        aksi={
          ubahMode && (
            <Tombol varian="bahaya" onClick={() => setHapus(true)} className="w-full sm:w-auto">
              Hapus perjalanan
            </Tombol>
          )
        }
      />
      <div className="wrap py-6 lg:py-8">
        <Kartu className="p-4 sm:p-6 lg:max-w-3xl">
          <form noValidate onSubmit={simpan} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Layanan" nama="perjalanan-layananId" error={errors.layananId} className="sm:col-span-2">
              <ComboboxLayanan
                id="perjalanan-layananId"
                nilai={isian.layanan}
                onPilih={(l) => set("layanan", { id: l.id, nama: l.nama })}
                error={errors.layananId}
                describedBy={errors.layananId ? "perjalanan-layananId-error" : undefined}
              />
            </Field>
            {layanan.data && layanan.data.id === isian.layanan?.id && !layanan.data.aktif && (
              <p className="text-kecil text-peringatan sm:col-span-2">
                Layanan ini nonaktif: perjalanannya tidak muncul di pencarian sampai layanan diaktifkan.
              </p>
            )}
            <Field label="Kelas" nama="perjalanan-kelas" error={errors.kelas}>
              <Pilihan
                {...atributField("perjalanan-kelas", errors.kelas)}
                disabled={!isian.layanan}
                opsi={[
                  { nilai: "", label: isian.layanan ? (layanan.memuat ? "Memuat kelas…" : "Pilih kelas") : "Pilih layanan dulu" },
                  ...kelasTersedia.map((k) => ({ nilai: k, label: k })),
                ]}
                value={isian.kelas}
                onChange={(e) => set("kelas", e.target.value)}
              />
            </Field>
            <Field label="Sumber jadwal" nama="perjalanan-sumberJadwal" error={errors.sumberJadwal}>
              <Pilihan
                {...atributField("perjalanan-sumberJadwal", errors.sumberJadwal)}
                opsi={(opsi.data?.sumberData ?? (Object.keys(LABEL_SUMBER_DATA) as SumberData[])).map((s) => ({ nilai: s, label: LABEL_SUMBER_DATA[s] }))}
                value={isian.sumberJadwal}
                onChange={(e) => set("sumberJadwal", e.target.value)}
              />
            </Field>
            <fieldset
              className="grid grid-cols-2 gap-3 sm:col-span-2"
              aria-describedby={errWaktu ? "perjalanan-waktuBerangkat-error" : "perjalanan-waktu-bantuan"}
            >
              <legend className="sr-only">Waktu berangkat (WIB)</legend>
              <Field label="Tanggal berangkat" nama="perjalanan-waktuBerangkat">
                <Input
                  {...atributField("perjalanan-waktuBerangkat", errWaktu)}
                  type="date"
                  value={isian.tanggal}
                  onChange={(e) => set("tanggal", e.target.value)}
                />
              </Field>
              <Field label="Jam berangkat (WIB)" nama="perjalanan-jam">
                <Input {...atributField("perjalanan-jam", errWaktu)} type="time" value={isian.jam} onChange={(e) => set("jam", e.target.value)} />
              </Field>
              {errWaktu ? (
                <p id="perjalanan-waktuBerangkat-error" className="col-span-2 text-kecil text-bahaya">
                  {errWaktu}
                </p>
              ) : (
                <p id="perjalanan-waktu-bantuan" className="col-span-2 text-kecil text-muted">
                  {BANTUAN_WAKTU}
                </p>
              )}
            </fieldset>
            <Field
              label="Durasi (menit)"
              nama="perjalanan-durasiMenit"
              error={errors.durasiMenit}
              bantuan={bantuanDurasi}
            >
              <Input
                {...atributField("perjalanan-durasiMenit", errors.durasiMenit, bantuanDurasi)}
                inputMode="numeric"
                className="angka"
                value={isian.durasiMenit}
                onChange={(e) => set("durasiMenit", e.target.value)}
                placeholder="600"
              />
            </Field>
            {/* Kapasitas mengikuti denah kursi jenis layanannya dan tidak bisa diisi admin (SPEC §3.2, KEPUTUSAN #13). */}
            <div className="flex flex-col gap-2">
              <p id="perjalanan-kapasitas-label" className="text-label font-medium text-ink">
                Kapasitas (kursi)
              </p>
              <p aria-labelledby="perjalanan-kapasitas-label" className="flex min-h-12 items-center rounded-sm border border-line bg-surface px-3 text-ink">
                {ubahMode && lama.data ? <span className="angka">{lama.data.perjalanan.kapasitas}</span> : <span className="text-muted">Diisi otomatis</span>}
              </p>
              <p className="text-kecil text-muted">Mengikuti denah kursi jenis layanannya; tidak bisa diubah.</p>
            </div>
            <Field
              label="Harga penuh (Rp)"
              nama="perjalanan-hargaPenuh"
              error={errors.hargaPenuh}
              bantuan={bantuanHarga}
            >
              <Input
                {...atributField("perjalanan-hargaPenuh", errors.hargaPenuh, bantuanHarga)}
                inputMode="numeric"
                className="angka"
                value={isian.hargaPenuh}
                onChange={(e) => set("hargaPenuh", e.target.value)}
                placeholder="450000"
              />
            </Field>
            {pesan && (
              <div className="sm:col-span-2">
                <PesanForm nada="bahaya">
                  <span role="alert">{pesan}</span>
                </PesanForm>
              </div>
            )}
            <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:col-span-2 sm:flex-row sm:justify-end">
              <TautanTombol to="/admin/perjalanan" varian="sekunder">
                Batal
              </TautanTombol>
              <Tombol type="submit" memuat={mengirim}>
                {mengirim ? "Menyimpan…" : ubahMode ? "Simpan perubahan" : "Tambah perjalanan"}
              </Tombol>
            </div>
          </form>
        </Kartu>
      </div>
      {ubahMode && (
        <DialogHapus
          terbuka={hapus}
          judul="Hapus perjalanan?"
          pesan={`Perjalanan ${isian.layanan?.nama} ${formatTanggal(isoWIB(isian.tanggal, isian.jam))} dihapus permanen. Perjalanan yang sudah punya pemesanan tidak bisa dihapus.`}
          endpoint={`/perjalanan/${id}`}
          onTutup={() => setHapus(false)}
          onTerhapus={() => navigate("/admin/perjalanan", { state: { pesan: `Perjalanan #${id} dihapus.` } })}
        />
      )}
    </>
  );
}
