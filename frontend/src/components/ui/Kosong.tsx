import type { ReactNode } from "react";

export function Kosong({ judul, pesan, aksi }: { judul: string; pesan?: string; aksi?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-line bg-surface px-6 py-12 sm:px-12">
      <h2 className="text-h2">{judul}</h2>
      {pesan && <p className="max-w-[62ch] text-muted">{pesan}</p>}
      {aksi && <div className="mt-3">{aksi}</div>}
    </div>
  );
}
