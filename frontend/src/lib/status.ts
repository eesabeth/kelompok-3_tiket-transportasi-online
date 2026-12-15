/** Label status dan aksi yang boleh ditampilkan; cermin tabel SPEC §1.1. Backend tetap penjaga terakhir. */
import type { Role, StatusPemesanan } from "./tipe";

export const LABEL_STATUS: Record<StatusPemesanan, string> = {
  MENUNGGU_PEMBAYARAN: "Menunggu pembayaran",
  MENUNGGU_VERIFIKASI: "Menunggu verifikasi",
  DIKONFIRMASI: "Dikonfirmasi",
  SELESAI: "Selesai",
  DITOLAK: "Ditolak",
  DIBATALKAN: "Dibatalkan",
  KEDALUWARSA: "Kedaluwarsa",
};

export type NadaStatus = "peringatan" | "info" | "sukses" | "bahaya" | "netral";

/** Nada lencana per status (docs/DESAIN.md §3). */
export const NADA_STATUS: Record<StatusPemesanan, NadaStatus> = {
  MENUNGGU_PEMBAYARAN: "peringatan",
  MENUNGGU_VERIFIKASI: "info",
  DIKONFIRMASI: "sukses",
  SELESAI: "sukses",
  DITOLAK: "bahaya",
  DIBATALKAN: "netral",
  KEDALUWARSA: "netral",
};

export type AksiUI = "UNGGAH_BUKTI" | "BATALKAN" | "TERIMA" | "TOLAK" | "SELESAI";

type PemesananWaktu = { status: StatusPemesanan; batasBayar: string; waktuNaik: string; waktuTurun: string };

export function aksiTersedia(p: PemesananWaktu, peran: Role, now: Date): AksiUI[] {
  const t = now.getTime();
  const aksi: AksiUI[] = [];
  if (peran === "PENUMPANG") {
    if (p.status === "MENUNGGU_PEMBAYARAN") {
      if (t <= Date.parse(p.batasBayar)) aksi.push("UNGGAH_BUKTI");
      aksi.push("BATALKAN");
    } else if (p.status === "DIKONFIRMASI" && t < Date.parse(p.waktuNaik)) {
      aksi.push("BATALKAN");
    }
  } else {
    if (p.status === "MENUNGGU_VERIFIKASI") {
      if (t < Date.parse(p.waktuNaik)) aksi.push("TERIMA");
      aksi.push("TOLAK");
    } else if (p.status === "DIKONFIRMASI" && t > Date.parse(p.waktuTurun)) {
      aksi.push("SELESAI");
    }
  }
  return aksi;
}
