import type { ReactNode } from "react";
import { LABEL_STATUS, NADA_STATUS, type NadaStatus } from "../../lib/status";
import type { StatusPemesanan } from "../../lib/tipe";

const NADA: Record<NadaStatus, string> = {
  peringatan: "bg-peringatan-soft text-peringatan",
  info: "bg-info-soft text-info",
  sukses: "bg-sukses-soft text-sukses",
  bahaya: "bg-bahaya-soft text-bahaya",
  netral: "bg-netral-soft text-netral",
};

/** Lencana kecil (label 13 px/500, bulat penuh). Warna status hanya dipakai di sini dan di kotak pesan. */
export function Lencana({ nada, children, className = "" }: { nada: NadaStatus; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-label font-medium whitespace-nowrap ${NADA[nada]} ${className}`}>
      {children}
    </span>
  );
}

export function LencanaStatus({ status, className }: { status: StatusPemesanan; className?: string }) {
  return (
    <Lencana nada={NADA_STATUS[status]} className={className}>
      {LABEL_STATUS[status]}
    </Lencana>
  );
}
