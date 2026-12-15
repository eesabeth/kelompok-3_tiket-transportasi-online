import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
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
import { apiFetch } from "../../lib/api";
import { useKirimForm } from "../../lib/formApi";
import { LABEL_JENIS_TITIK, useJudulHalaman } from "../../lib/label";
import type { JenisTitik, Opsi } from "../../lib/tipe";
import { useApi } from "../../lib/useApi";
import type { BarisTitik } from "./DaftarTitik";

type Isian = { nama: string; kode: string; jenis: string; kota: string; wilayah: string; lat: string; lng: string };
const KOSONG: Isian = { nama: "", kode: "", jenis: "STASIUN", kota: "", wilayah: "", lat: "", lng: "" };
const FIELD = ["nama", "kode", "jenis", "kota", "wilayah", "lat", "lng"];
const BANTUAN_WILAYAH = "Kosongkan untuk diisi otomatis dari kota. Penumpang mencari berdasarkan wilayah ini.";
const BANTUAN_KOORDINAT = "Isi lintang dan bujur berdua, atau kosongkan berdua (titik tidak tampil di peta).";

const dariData = (t: BarisTitik): Isian => ({
  nama: t.nama,
  kode: t.kode ?? "",
  jenis: t.jenis,
  kota: t.kota,
  wilayah: t.wilayah ?? "",
  lat: t.lat?.toString() ?? "",
  lng: t.lng?.toString() ?? "",
});

/** "−7,26" / "-7.26" → -7.26; kosong → null; bukan angka → undefined. */
function angka(s: string): number | null | undefined {
  const t = s.trim().replace(/−/g, "-").replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

/** /admin/titik/baru dan /admin/titik/:id. */
export default function FormTitik() {
  const { id } = useParams();
  return <Isi key={id ?? "baru"} id={id} />;
}

function Isi({ id }: { id?: string }) {
  const ubahMode = id !== undefined;
  useJudulHalaman(ubahMode ? "Ubah titik" : "Tambah titik");
  const navigate = useNavigate();
  const lama = useApi<BarisTitik>(ubahMode ? `/titik/${encodeURIComponent(id)}` : null);
  const opsi = useApi<Opsi>("/opsi");
  const [isian, setIsian] = useState<Isian>(KOSONG);
  const [terisi, setTerisi] = useState(!ubahMode);
  const [hapus, setHapus] = useState(false);
  const { errors, pesan, mengirim, kirim, setErrors, hapusErrorIsian } = useKirimForm("titik", FIELD);

  if (lama.data && !terisi) {
    setTerisi(true);
    setIsian(dariData(lama.data));
  }
  const set = (k: keyof Isian) => (e: { target: { value: string } }) => setIsian((s) => ({ ...s, [k]: e.target.value }));

  const simpan = (e: FormEvent) => {
    e.preventDefault();
    const lat = angka(isian.lat);
    const lng = angka(isian.lng);
    const salah: Record<string, string> = {};
    if (lat === undefined) salah.lat = "Lintang harus angka, mis. -7.2653";
    if (lng === undefined) salah.lng = "Bujur harus angka, mis. 112.7527";
    if (Object.keys(salah).length) return setErrors(salah);
    const body = { nama: isian.nama, kode: isian.kode.trim() || null, jenis: isian.jenis, kota: isian.kota, wilayah: isian.wilayah.trim() || null, lat, lng };
    void kirim(async () => {
      const t = await apiFetch<BarisTitik>(ubahMode ? `/titik/${id}` : "/titik", { method: ubahMode ? "PUT" : "POST", body });
      navigate("/admin/titik", {
        state: { pesan: `Titik "${t.nama}" ${ubahMode ? "diperbarui" : "ditambahkan"}${t.wilayah ? ` (wilayah ${t.wilayah})` : ""}.` },
      });
    });
  };

  const kembali = { ke: "/admin/titik", teks: "Semua titik" };
  if (ubahMode && lama.error?.status === 404) {
    return (
      <>
        <KepalaForm kembali={kembali} judul="Titik tidak ditemukan" />
        <div className="wrap py-8">
          <Kosong judul={`Tidak ada titik dengan id ${id}`} aksi={<TautanTombol to="/admin/titik">Semua titik</TautanTombol>} />
        </div>
      </>
    );
  }
  if (!terisi) {
    return (
      <>
        <KepalaForm kembali={kembali} judul="Ubah titik" />
        <div className="wrap py-8">
          {lama.error ? (
            <GagalMuat error={lama.error} judul="Titik belum bisa dimuat" onCobaLagi={lama.muatUlang} />
          ) : (
            <Memuat baris={5} label="Memuat titik" />
          )}
        </div>
      </>
    );
  }

  const jenis = (opsi.data?.jenisTitik ?? (Object.keys(LABEL_JENIS_TITIK) as JenisTitik[])).map((j) => ({ nilai: j, label: LABEL_JENIS_TITIK[j] }));
  return (
    <>
      <KepalaForm
        kembali={kembali}
        judul={ubahMode ? (lama.data?.nama ?? "Ubah titik") : "Tambah titik"}
        keterangan={ubahMode && lama.data ? `Dipakai ${lama.data.jumlahLayanan} layanan` : "Titik baru bisa langsung dipakai di rute layanan."}
        aksi={
          ubahMode && (
            <Tombol varian="bahaya" onClick={() => setHapus(true)} className="w-full sm:w-auto">
              Hapus titik
            </Tombol>
          )
        }
      />
      <div className="wrap py-6 lg:py-8">
        <Kartu className="p-4 sm:p-6 lg:max-w-3xl">
          <form noValidate onSubmit={simpan} onChange={hapusErrorIsian} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Nama" nama="titik-nama" error={errors.nama} className="sm:col-span-2">
              <Input {...atributField("titik-nama", errors.nama)} value={isian.nama} onChange={set("nama")} maxLength={100} placeholder="Surabaya Gubeng" />
            </Field>
            <Field label="Jenis" nama="titik-jenis" error={errors.jenis}>
              <Pilihan {...atributField("titik-jenis", errors.jenis)} opsi={jenis} value={isian.jenis} onChange={set("jenis")} />
            </Field>
            <Field label="Kode (opsional)" nama="titik-kode" error={errors.kode}>
              <Input {...atributField("titik-kode", errors.kode)} value={isian.kode} onChange={set("kode")} maxLength={20} placeholder="SGU" />
            </Field>
            <Field label="Kota/kabupaten" nama="titik-kota" error={errors.kota}>
              <Input {...atributField("titik-kota", errors.kota)} value={isian.kota} onChange={set("kota")} maxLength={100} placeholder="Kota Surabaya" />
            </Field>
            <Field label="Wilayah (opsional)" nama="titik-wilayah" error={errors.wilayah} bantuan={BANTUAN_WILAYAH}>
              <Input
                {...atributField("titik-wilayah", errors.wilayah, BANTUAN_WILAYAH)}
                value={isian.wilayah}
                onChange={set("wilayah")}
                maxLength={100}
                list="daftar-wilayah"
                placeholder="Surabaya"
              />
              <datalist id="daftar-wilayah">
                {opsi.data?.wilayah.map((w) => (
                  <option key={w} value={w} />
                ))}
              </datalist>
            </Field>
            <Field label="Lintang (opsional)" nama="titik-lat" error={errors.lat} bantuan={BANTUAN_KOORDINAT}>
              <Input
                {...atributField("titik-lat", errors.lat, BANTUAN_KOORDINAT)}
                inputMode="decimal"
                value={isian.lat}
                onChange={set("lat")}
                placeholder="-7.2653"
                className="angka"
              />
            </Field>
            <Field label="Bujur (opsional)" nama="titik-lng" error={errors.lng}>
              <Input
                {...atributField("titik-lng", errors.lng)}
                inputMode="decimal"
                value={isian.lng}
                onChange={set("lng")}
                placeholder="112.7527"
                className="angka"
              />
            </Field>
            {pesan && (
              <div className="sm:col-span-2">
                <PesanForm nada="bahaya">{pesan}</PesanForm>
              </div>
            )}
            <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:col-span-2 sm:flex-row sm:justify-end">
              <TautanTombol to="/admin/titik" varian="sekunder">
                Batal
              </TautanTombol>
              <Tombol type="submit" memuat={mengirim}>
                {mengirim ? "Menyimpan…" : ubahMode ? "Simpan perubahan" : "Tambah titik"}
              </Tombol>
            </div>
          </form>
        </Kartu>
      </div>
      {ubahMode && (
        <DialogHapus
          terbuka={hapus}
          judul="Hapus titik?"
          pesan={`"${isian.nama}" dihapus permanen. Titik yang masih dipakai rute layanan atau pemesanan tidak bisa dihapus.`}
          endpoint={`/titik/${id}`}
          onTutup={() => setHapus(false)}
          onTerhapus={() => navigate("/admin/titik", { state: { pesan: `Titik "${isian.nama}" dihapus.` } })}
        />
      )}
    </>
  );
}
