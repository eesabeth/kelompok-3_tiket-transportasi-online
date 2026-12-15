import { useEffect, useState } from "react";
import { ApiError, apiBlob } from "../../lib/api";
import { Memuat } from "../ui/Memuat";

type Keadaan = { url: string; pdf: boolean } | { error: string } | null;

/**
 * Bukti bayar lewat endpoint ber-auth: fetch dengan Bearer → blob → object URL (bukan tautan file statis, SPEC §5).
 * Gambar tampil langsung; PDF dibuka di tab baru lewat tautan (bukan window.open setelah await, yang diblokir browser).
 */
export function LihatBukti({ kode, versi = "" }: { kode: string; versi?: string }) {
  const [keadaan, setKeadaan] = useState<Keadaan>(null);
  const [ulang, setUlang] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    let url: string | null = null;
    apiBlob(`/pemesanan/${encodeURIComponent(kode)}/bukti`, ac.signal)
      .then((b) => {
        url = URL.createObjectURL(b);
        setKeadaan({ url, pdf: b.type === "application/pdf" });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        setKeadaan({ error: e instanceof ApiError ? e.message : "Bukti bayar belum bisa dimuat." });
      });
    return () => {
      ac.abort();
      if (url) URL.revokeObjectURL(url);
      setKeadaan(null);
    };
  }, [kode, versi, ulang]);

  if (!keadaan) return <Memuat baris={1} label="Memuat bukti bayar" />;
  if ("error" in keadaan) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-bahaya/30 bg-bahaya-soft px-4 py-3 text-kecil text-bahaya">
        {keadaan.error}
        <button type="button" onClick={() => setUlang((n) => n + 1)} className="font-medium underline underline-offset-4">
          Coba lagi
        </button>
      </div>
    );
  }
  if (keadaan.pdf) {
    return (
      <a href={keadaan.url} target="_blank" rel="noopener" className="w-fit font-medium text-accent underline-offset-4 hover:underline">
        Buka bukti bayar (PDF) di tab baru
      </a>
    );
  }
  return (
    <a
      href={keadaan.url}
      target="_blank"
      rel="noopener"
      className="block w-fit overflow-hidden rounded-md border border-line"
      title="Buka ukuran penuh di tab baru"
    >
      <img src={keadaan.url} alt={`Bukti bayar pemesanan ${kode}`} className="max-h-[320px] w-auto bg-surface object-contain" />
    </a>
  );
}
