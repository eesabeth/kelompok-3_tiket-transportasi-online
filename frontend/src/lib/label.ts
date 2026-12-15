import { useEffect } from "react";
import type { JenisTitik, JenisTransportasi, SumberData } from "./tipe";

export const LABEL_JENIS_TITIK: Record<JenisTitik, string> = {
  STASIUN: "Stasiun",
  TERMINAL: "Terminal",
  AGEN: "Agen",
  POOL: "Pool",
  LAINNYA: "Titik naik/turun",
};

export const LABEL_JENIS_TRANSPORTASI: Record<JenisTransportasi, string> = { KERETA: "Kereta", BUS: "Bus" };

/** Judul tab browser per halaman: "<judul> · Lintas". */
export function useJudulHalaman(judul: string) {
  useEffect(() => {
    document.title = `${judul} · Lintas`;
  }, [judul]);
}

export const LABEL_SUMBER_DATA: Record<SumberData, string> = {
  ACCESS_SCREENSHOT: "Aplikasi resmi (tangkapan layar)",
  SUMBER_WEB: "Sumber web",
  SIMULASI: "Simulasi",
};
