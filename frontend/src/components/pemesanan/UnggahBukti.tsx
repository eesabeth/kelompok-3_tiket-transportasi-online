import { useState, type FormEvent } from "react";
import { apiFetch } from "../../lib/api";
import { useKirimForm } from "../../lib/formApi";
import type { DetailPemesanan } from "../../lib/tipe";
import { PesanForm } from "../auth/BingkaiAuth";
import { Field, atributField } from "../ui/Field";
import { Tombol } from "../ui/Tombol";

const BANTUAN = "JPG, PNG, atau PDF, maksimal 2 MB.";
const MAKS_BYTE = 2 * 1024 * 1024;
const EKSTENSI = /\.(jpe?g|png|pdf)$/i;

/** Unggah bukti bayar (multipart, field `bukti`). Cek ringan di browser; aturan sebenarnya tetap di backend (400 errors.bukti). */
export function UnggahBukti({ kode, onBerhasil }: { kode: string; onBerhasil: (d: DetailPemesanan) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const { errors, pesan, mengirim, kirim, setErrors } = useKirimForm("unggah", ["bukti"]);

  const tanganiKirim = (e: FormEvent) => {
    e.preventDefault();
    if (!file) return setErrors({ bukti: "Pilih file bukti bayar dulu." });
    if (!EKSTENSI.test(file.name)) return setErrors({ bukti: "File harus JPG, PNG, atau PDF." });
    if (file.size > MAKS_BYTE) return setErrors({ bukti: "Ukuran file maksimal 2 MB." });
    void kirim(async () => {
      const data = new FormData();
      data.append("bukti", file);
      onBerhasil(await apiFetch<DetailPemesanan>(`/pemesanan/${encodeURIComponent(kode)}/bukti`, { method: "POST", body: data }));
    });
  };

  return (
    <form noValidate onSubmit={tanganiKirim} className="flex flex-col gap-4">
      <Field label="Bukti transfer" nama="unggah-bukti" error={errors.bukti} bantuan={BANTUAN}>
        <input
          {...atributField("unggah-bukti", errors.bukti, BANTUAN)}
          type="file"
          name="bukti"
          accept=".jpg,.jpeg,.png,.pdf"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setErrors({});
          }}
          className="block w-full rounded-md border border-line-strong bg-ground text-isi text-ink file:mr-4 file:min-h-11 file:cursor-pointer file:border-0 file:border-r file:border-line file:bg-surface file:px-4 file:font-medium file:text-ink hover:file:bg-line aria-invalid:border-bahaya"
        />
      </Field>
      {pesan && <PesanForm nada="bahaya">{pesan}</PesanForm>}
      <Tombol type="submit" memuat={mengirim} className="sm:w-fit">
        {mengirim ? "Mengunggah…" : "Unggah bukti bayar"}
      </Tombol>
    </form>
  );
}
