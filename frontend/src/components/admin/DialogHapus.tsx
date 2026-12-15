import { useState } from "react";
import { apiFetch } from "../../lib/api";
import { pesanKonflik } from "../../lib/pesanKonflik";
import { PesanForm } from "../auth/BingkaiAuth";
import { Dialog } from "../ui/Dialog";
import { Tombol } from "../ui/Tombol";

type Props = { terbuka: boolean; judul: string; pesan: string; endpoint: string; onTutup: () => void; onTerhapus: () => void };

/** Konfirmasi hapus. 409 (MASIH_DIPAKAI, dst.) ditampilkan di dalam dialog; data tidak berubah. */
export function DialogHapus({ terbuka, judul, pesan, endpoint, onTutup, onTerhapus }: Props) {
  const [mengirim, setMengirim] = useState(false);
  const [gagal, setGagal] = useState<string | null>(null);
  const tutup = () => {
    if (mengirim) return;
    setGagal(null);
    onTutup();
  };
  const hapus = async () => {
    setMengirim(true);
    setGagal(null);
    try {
      await apiFetch(endpoint, { method: "DELETE" });
      onTerhapus();
    } catch (e) {
      setGagal(pesanKonflik(e));
    } finally {
      setMengirim(false);
    }
  };
  return (
    <Dialog terbuka={terbuka} judul={judul} onTutup={tutup}>
      <div className="flex flex-col gap-6">
        <p className="text-ink">{pesan}</p>
        {gagal && (
          <PesanForm nada="bahaya">
            <span role="alert">{gagal}</span>
          </PesanForm>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Tombol varian="sekunder" onClick={tutup} disabled={mengirim}>
            {gagal ? "Tutup" : "Batal"}
          </Tombol>
          {!gagal && (
            <Tombol varian="bahaya" onClick={() => void hapus()} memuat={mengirim}>
              {mengirim ? "Menghapus…" : "Ya, hapus"}
            </Tombol>
          )}
        </div>
      </div>
    </Dialog>
  );
}
