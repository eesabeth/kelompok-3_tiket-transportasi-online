import { useState, type FormEvent } from "react";
import { ApiError, apiFetch } from "../../lib/api";
import { useKirimForm } from "../../lib/formApi";
import type { DetailPemesanan } from "../../lib/tipe";
import { PesanForm } from "../auth/BingkaiAuth";
import { Field, atributField } from "../ui/Field";
import { KELAS_KONTROL } from "../ui/Input";
import { Tombol } from "../ui/Tombol";

const MIN = 5;
const BANTUAN = "Ditampilkan ke penumpang. Minimal 5 karakter.";

type Props = {
  kode: string;
  onBerhasil: (d: DetailPemesanan) => void;
  /** 409 (status sudah berubah): dialog ditutup, halaman menampilkan pesan lalu memuat ulang. */
  onKonflik: (e: ApiError) => void;
  onBatal: () => void;
};

/** Isi dialog Tolak pembayaran: alasan wajib (min 5 karakter), errors.alasan dari API di bawah isian. */
export function FormTolak({ kode, onBerhasil, onKonflik, onBatal }: Props) {
  const [alasan, setAlasan] = useState("");
  const { errors, pesan, mengirim, kirim, setErrors, hapusErrorIsian } = useKirimForm("tolak", ["alasan"]);

  const tanganiKirim = (e: FormEvent) => {
    e.preventDefault();
    if (alasan.trim().length < MIN) return setErrors({ alasan: `Alasan minimal ${MIN} karakter.` });
    void kirim(async () => {
      try {
        onBerhasil(await apiFetch<DetailPemesanan>(`/pemesanan/${encodeURIComponent(kode)}/tolak`, { method: "POST", body: { alasan: alasan.trim() } }));
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) return onKonflik(err);
        throw err;
      }
    });
  };

  return (
    <form noValidate onSubmit={tanganiKirim} onChange={hapusErrorIsian} className="flex flex-col gap-6">
      <p className="text-ink">Pemesanan {kode} ditolak dan kursinya dilepas. Penolakan tidak bisa diurungkan.</p>
      <Field label="Alasan penolakan" nama="tolak-alasan" error={errors.alasan} bantuan={BANTUAN}>
        <textarea
          {...atributField("tolak-alasan", errors.alasan, BANTUAN)}
          rows={3}
          maxLength={500}
          value={alasan}
          placeholder="Contoh: nominal transfer tidak sesuai total"
          onChange={(e) => setAlasan(e.target.value)}
          className={`${KELAS_KONTROL} min-h-24 py-3`}
        />
      </Field>
      {pesan && <PesanForm nada="bahaya">{pesan}</PesanForm>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Tombol type="button" varian="sekunder" onClick={onBatal} disabled={mengirim}>
          Batal
        </Tombol>
        <Tombol type="submit" varian="bahaya" memuat={mengirim}>
          {mengirim ? "Menolak…" : "Tolak pembayaran"}
        </Tombol>
      </div>
    </form>
  );
}
