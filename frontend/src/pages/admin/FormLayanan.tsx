import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { DialogHapus } from "../../components/admin/DialogHapus";
import { EditorRute, type TitikRute } from "../../components/admin/EditorRute";
import { KepalaForm } from "../../components/admin/KepalaForm";
import { PesanForm } from "../../components/auth/BingkaiAuth";
import { Field, atributField } from "../../components/ui/Field";
import { GagalMuat } from "../../components/ui/GagalMuat";
import { Ikon } from "../../components/ui/Ikon";
import { Input, KELAS_KONTROL } from "../../components/ui/Input";
import { Kartu } from "../../components/ui/Kartu";
import { Kosong } from "../../components/ui/Kosong";
import { Memuat } from "../../components/ui/Memuat";
import { Pilihan } from "../../components/ui/Pilihan";
import { TautanTombol, Tombol } from "../../components/ui/Tombol";
import { ApiError, apiFetch } from "../../lib/api";
import { useKirimForm } from "../../lib/formApi";
import { LABEL_JENIS_TITIK, LABEL_JENIS_TRANSPORTASI, LABEL_SUMBER_DATA, useJudulHalaman } from "../../lib/label";
import { pesanKonflik } from "../../lib/pesanKonflik";
import type { JenisTitik, JenisTransportasi, Opsi, SumberData } from "../../lib/tipe";
import { useApi } from "../../lib/useApi";

type DetailLayanan = {
  id: number;
  operatorId: number;
  jenis: JenisTransportasi;
  nama: string;
  nomor: string | null;
  kelasTersedia: string[];
  statusData: SumberData;
  sumber: string[];
  catatan: string | null;
  aktif: boolean;
  jumlahPerjalanan: number;
  rute: { urutan: number; titikId: number; bisaNaik: boolean; bisaTurun: boolean; titik: { id: number; nama: string; jenis: JenisTitik; kota: string } }[];
};
type Operator = { id: number; nama: string; jenis: JenisTransportasi };
type Isian = {
  jenis: JenisTransportasi;
  operatorId: string;
  nama: string;
  nomor: string;
  kelas: string[];
  statusData: string;
  sumber: string;
  catatan: string;
  aktif: boolean;
  rute: TitikRute[];
};

const KOSONG: Isian = {
  jenis: "KERETA",
  operatorId: "",
  nama: "",
  nomor: "",
  kelas: [""],
  statusData: "SIMULASI",
  sumber: "",
  catatan: "",
  aktif: true,
  rute: [],
};
const FIELD_TETAP = ["jenis", "operatorId", "nama", "nomor", "kelasTersedia", "statusData", "aktif", "sumber", "catatan", "rute"];
const BANTUAN_SUMBER = "Satu tautan atau keterangan per baris.";

const dariData = (l: DetailLayanan): Isian => ({
  jenis: l.jenis,
  operatorId: String(l.operatorId),
  nama: l.nama,
  nomor: l.nomor ?? "",
  kelas: l.kelasTersedia.length ? l.kelasTersedia : [""],
  statusData: l.statusData,
  sumber: l.sumber.join("\n"),
  catatan: l.catatan ?? "",
  aktif: l.aktif,
  rute: l.rute.map((r) => ({
    titikId: r.titikId,
    nama: r.titik.nama,
    keterangan: `${LABEL_JENIS_TITIK[r.titik.jenis]} · ${r.titik.kota}`,
    bisaNaik: r.bisaNaik,
    bisaTurun: r.bisaTurun,
  })),
});

/** /admin/layanan/baru dan /admin/layanan/:id. */
export default function FormLayanan() {
  const { id } = useParams();
  return <Isi key={id ?? "baru"} id={id} />;
}

function Isi({ id }: { id?: string }) {
  const ubahMode = id !== undefined;
  useJudulHalaman(ubahMode ? "Ubah layanan" : "Tambah layanan");
  const navigate = useNavigate();
  const lama = useApi<DetailLayanan>(ubahMode ? `/layanan/${encodeURIComponent(id)}` : null);
  const opsi = useApi<Opsi>("/opsi");
  const [isian, setIsian] = useState<Isian>(KOSONG);
  const [terisi, setTerisi] = useState(!ubahMode);
  const [hapus, setHapus] = useState(false);
  const operator = useApi<Operator[]>(`/operator?jenisTransportasi=${isian.jenis}`);
  // Error kelas dan rute per baris ikut urutan fokus (id `layanan-kelasTersedia.<i>`, `layanan-rute.<i>.titikId`).
  const urutanField = [
    ...FIELD_TETAP.slice(0, 4),
    ...isian.kelas.map((_, i) => `kelasTersedia.${i}`),
    ...FIELD_TETAP.slice(4),
    ...isian.rute.map((_, i) => `rute.${i}.titikId`),
  ];
  const { errors, pesan, mengirim, kirim, setPesan, hapusError } = useKirimForm("layanan", urutanField);

  if (lama.data && !terisi) {
    setTerisi(true);
    setIsian(dariData(lama.data));
  }
  // Mengubah isian menghapus error field API-nya (kelas → kelasTersedia, rute → rute.<i>.titikId).
  const set = <K extends keyof Isian>(k: K, v: Isian[K]) => {
    hapusError(k === "kelas" ? "kelasTersedia" : k);
    setIsian((s) => ({ ...s, [k]: v }));
  };

  const simpan = (e: FormEvent) => {
    e.preventDefault();
    const body = {
      jenis: isian.jenis,
      operatorId: Number(isian.operatorId),
      nama: isian.nama,
      nomor: isian.nomor.trim() || null,
      kelasTersedia: isian.kelas.map((k) => k.trim()).filter(Boolean),
      statusData: isian.statusData,
      sumber: isian.sumber
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      catatan: isian.catatan.trim() || null,
      aktif: isian.aktif,
      rute: isian.rute.map(({ titikId, bisaNaik, bisaTurun }) => ({ titikId, bisaNaik, bisaTurun })),
    };
    void kirim(async () => {
      try {
        const l = await apiFetch<DetailLayanan>(ubahMode ? `/layanan/${id}` : "/layanan", { method: ubahMode ? "PUT" : "POST", body });
        navigate("/admin/layanan", {
          state: { pesan: `Layanan "${l.nama}" ${ubahMode ? "diperbarui" : "ditambahkan"}${l.aktif ? "" : " (nonaktif: tidak muncul di pencarian)"}.` },
        });
      } catch (err) {
        // 409 bukan error per field: tampilkan dengan saran, isian tetap.
        if (err instanceof ApiError && err.status === 409) {
          setPesan(pesanKonflik(err));
          return;
        }
        throw err;
      }
    });
  };

  const kembali = { ke: "/admin/layanan", teks: "Semua layanan" };
  if (ubahMode && lama.error?.status === 404) {
    return (
      <>
        <KepalaForm kembali={kembali} judul="Layanan tidak ditemukan" />
        <div className="wrap py-8">
          <Kosong judul={`Tidak ada layanan dengan id ${id}`} aksi={<TautanTombol to="/admin/layanan">Semua layanan</TautanTombol>} />
        </div>
      </>
    );
  }
  if (!terisi) {
    return (
      <>
        <KepalaForm kembali={kembali} judul="Ubah layanan" />
        <div className="wrap py-8">
          {lama.error ? (
            <GagalMuat error={lama.error} judul="Layanan belum bisa dimuat" onCobaLagi={lama.muatUlang} />
          ) : (
            <Memuat baris={6} label="Memuat layanan" />
          )}
        </div>
      </>
    );
  }

  const opsiOperator = [
    { nilai: "", label: operator.memuat ? "Memuat operator…" : "Pilih operator" },
    ...(operator.data ?? []).map((o) => ({ nilai: String(o.id), label: o.nama })),
  ];
  const saranKelas = opsi.data?.kelas[isian.jenis] ?? [];
  const errorKelas = errors.kelasTersedia;

  return (
    <>
      <KepalaForm
        kembali={kembali}
        judul={ubahMode ? (lama.data?.nama ?? "Ubah layanan") : "Tambah layanan"}
        keterangan={
          ubahMode && lama.data
            ? `${LABEL_JENIS_TRANSPORTASI[lama.data.jenis]} · ${lama.data.jumlahPerjalanan} jadwal perjalanan. Setelah ada pemesanan, rute, jenis, dan operator terkunci.`
            : "Satu layanan = satu arah. Arah kebalikan dibuat sebagai layanan terpisah."
        }
        aksi={
          ubahMode && (
            <Tombol varian="bahaya" onClick={() => setHapus(true)} className="w-full sm:w-auto">
              Hapus layanan
            </Tombol>
          )
        }
      />
      <form noValidate onSubmit={simpan} className="wrap grid grid-cols-1 gap-6 py-6 lg:grid-cols-12 lg:py-8">
        <Kartu className="flex flex-col gap-5 p-4 sm:p-6 lg:col-span-5 lg:self-start">
          <h2 className="text-h2">Data layanan</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-1">
            <Field label="Jenis transportasi" nama="layanan-jenis" error={errors.jenis}>
              <Pilihan
                {...atributField("layanan-jenis", errors.jenis)}
                opsi={[
                  { nilai: "KERETA", label: "Kereta" },
                  { nilai: "BUS", label: "Bus" },
                ]}
                value={isian.jenis}
                onChange={(e) => {
                  const jenis = e.target.value as JenisTransportasi;
                  // Operator dan titik rute bergantung jenis; jangan bawa pilihan yang pasti ditolak.
                  hapusError("jenis", "operatorId", "rute");
                  setIsian((s) => ({ ...s, jenis, operatorId: "", rute: s.jenis === jenis ? s.rute : [] }));
                }}
              />
            </Field>
            <Field
              label="Operator"
              nama="layanan-operatorId"
              error={errors.operatorId ?? (operator.error ? `Operator belum bisa dimuat: ${operator.error.message}` : undefined)}
            >
              <Pilihan
                {...atributField("layanan-operatorId", errors.operatorId)}
                opsi={opsiOperator}
                value={isian.operatorId}
                onChange={(e) => set("operatorId", e.target.value)}
              />
            </Field>
            <Field label="Nama" nama="layanan-nama" error={errors.nama}>
              <Input
                {...atributField("layanan-nama", errors.nama)}
                value={isian.nama}
                maxLength={100}
                onChange={(e) => set("nama", e.target.value)}
                placeholder="Argo Semeru"
              />
            </Field>
            <Field label="Nomor (opsional)" nama="layanan-nomor" error={errors.nomor}>
              <Input
                {...atributField("layanan-nomor", errors.nomor)}
                value={isian.nomor}
                maxLength={20}
                onChange={(e) => set("nomor", e.target.value)}
                placeholder="6"
              />
            </Field>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-kecil font-medium text-ink">Kelas tersedia</legend>
            {isian.kelas.map((k, i) => {
              const err = errors[`kelasTersedia.${i}`];
              return (
                <div key={i} className="flex flex-col gap-1">
                  <div className="flex gap-2">
                    <Input
                      {...atributField(`layanan-kelasTersedia.${i}`, err)}
                      aria-label={`Kelas ${i + 1}`}
                      list="saran-kelas"
                      value={k}
                      maxLength={50}
                      onChange={(e) =>
                        set(
                          "kelas",
                          isian.kelas.map((x, j) => (j === i ? e.target.value : x)),
                        )
                      }
                      placeholder={saranKelas[0] ?? "Eksekutif"}
                    />
                    <button
                      type="button"
                      aria-label={`Hapus kelas ${k || i + 1}`}
                      disabled={isian.kelas.length === 1}
                      onClick={() =>
                        set(
                          "kelas",
                          isian.kelas.filter((_, j) => j !== i),
                        )
                      }
                      className="grid size-12 shrink-0 place-items-center rounded-sm border border-line-strong text-muted hover:text-ink disabled:opacity-30"
                    >
                      <Ikon nama="silang" ukuran={18} />
                    </button>
                  </div>
                  {err && <p className="text-kecil text-bahaya">{err}</p>}
                </div>
              );
            })}
            <datalist id="saran-kelas">
              {saranKelas.map((k) => (
                <option key={k} value={k} />
              ))}
            </datalist>
            {errorKelas && (
              <p id="layanan-kelasTersedia" tabIndex={-1} className="flex items-start gap-1.5 text-kecil text-bahaya">
                <Ikon nama="peringatan" ukuran={16} className="mt-0.5 shrink-0" />
                {errorKelas}
              </p>
            )}
            <button
              type="button"
              disabled={isian.kelas.length >= 10}
              onClick={() => set("kelas", [...isian.kelas, ""])}
              className="w-fit py-2 text-kecil font-medium text-accent underline-offset-4 hover:underline disabled:text-muted"
            >
              + Tambah kelas
            </button>
          </fieldset>

          <Field label="Status data" nama="layanan-statusData" error={errors.statusData}>
            <Pilihan
              {...atributField("layanan-statusData", errors.statusData)}
              opsi={(opsi.data?.sumberData ?? (Object.keys(LABEL_SUMBER_DATA) as SumberData[])).map((s) => ({ nilai: s, label: LABEL_SUMBER_DATA[s] }))}
              value={isian.statusData}
              onChange={(e) => set("statusData", e.target.value)}
            />
          </Field>
          <Field label="Sumber (opsional)" nama="layanan-sumber" error={errors.sumber} bantuan={BANTUAN_SUMBER}>
            <textarea
              {...atributField("layanan-sumber", errors.sumber, BANTUAN_SUMBER)}
              rows={3}
              value={isian.sumber}
              onChange={(e) => set("sumber", e.target.value)}
              className={`${KELAS_KONTROL} py-3`}
            />
          </Field>
          <Field label="Catatan (opsional)" nama="layanan-catatan" error={errors.catatan}>
            <textarea
              {...atributField("layanan-catatan", errors.catatan)}
              rows={3}
              maxLength={1000}
              value={isian.catatan}
              onChange={(e) => set("catatan", e.target.value)}
              className={`${KELAS_KONTROL} py-3`}
            />
          </Field>
          <label className="flex min-h-11 items-start gap-3 rounded-md border border-line p-3">
            <input
              id="layanan-aktif"
              type="checkbox"
              className="mt-1 size-4 accent-accent"
              checked={isian.aktif}
              onChange={(e) => set("aktif", e.target.checked)}
            />
            <span className="flex flex-col">
              <span className="font-medium text-ink">Aktif</span>
              <span className="text-kecil text-muted">Nonaktif: tidak muncul di pencarian dan saran turun; pemesanan yang sudah ada tetap berlaku.</span>
            </span>
          </label>
        </Kartu>

        <div className="flex flex-col gap-6 lg:col-span-7">
          <Kartu className="flex flex-col gap-4 p-4 sm:p-6">
            <div className="flex flex-col gap-1">
              <h2 className="text-h2">Rute ({isian.rute.length} titik)</h2>
              <p className="text-kecil text-muted">
                Urut dari asal ke tujuan. {isian.jenis === "KERETA" ? "Kereta hanya melewati stasiun." : "Bus melewati terminal, agen, atau pool."}
              </p>
            </div>
            <EditorRute nilai={isian.rute} onUbah={(v) => set("rute", v)} jenisTransportasi={isian.jenis} errors={errors} />
          </Kartu>
          {pesan && (
            <PesanForm nada="bahaya">
              <span role="alert">{pesan}</span>
            </PesanForm>
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <TautanTombol to="/admin/layanan" varian="sekunder">
              Batal
            </TautanTombol>
            <Tombol type="submit" memuat={mengirim}>
              {mengirim ? "Menyimpan…" : ubahMode ? "Simpan perubahan" : "Tambah layanan"}
            </Tombol>
          </div>
        </div>
      </form>
      {ubahMode && (
        <DialogHapus
          terbuka={hapus}
          judul="Hapus layanan?"
          pesan={`"${isian.nama}" beserta rutenya dihapus permanen. Layanan yang masih punya jadwal perjalanan tidak bisa dihapus; nonaktifkan saja.`}
          endpoint={`/layanan/${id}`}
          onTutup={() => setHapus(false)}
          onTerhapus={() => navigate("/admin/layanan", { state: { pesan: `Layanan "${isian.nama}" dihapus.` } })}
        />
      )}
    </>
  );
}
