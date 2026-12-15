import type { ReactNode } from "react";
import { Kartu } from "../ui/Kartu";

/** Kerangka halaman masuk/daftar: kartu sempit di tengah, di atas latar surface. */
export function BingkaiAuth({ judul, pengantar, children, kaki }: { judul: string; pengantar: string; children: ReactNode; kaki: ReactNode }) {
  return (
    <section aria-labelledby="judul-auth" className="bg-surface py-8 sm:py-16">
      <div className="wrap">
        <Kartu className="mx-auto flex w-full max-w-[448px] flex-col gap-6 p-6 sm:p-8">
          <div className="flex flex-col gap-2">
            <h1 id="judul-auth" className="text-judul tracking-display">
              {judul}
            </h1>
            <p className="text-muted">{pengantar}</p>
          </div>
          {children}
          <div className="border-t border-line pt-6 text-kecil text-muted">{kaki}</div>
        </Kartu>
      </div>
    </section>
  );
}

/** Pesan umum form (bukan per field), dibacakan pembaca layar. */
export function PesanForm({ nada, children }: { nada: "bahaya" | "info"; children: ReactNode }) {
  const kelas = nada === "bahaya" ? "border-bahaya bg-bahaya-soft" : "border-info bg-info-soft";
  return (
    <p role={nada === "bahaya" ? "alert" : "status"} className={`rounded-md border px-4 py-3 text-kecil text-ink ${kelas}`}>
      {children}
    </p>
  );
}
