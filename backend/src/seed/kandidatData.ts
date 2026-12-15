/**
 * Kandidat titik turun rekomendasi dari DATA RISET (bukan database), dinormalisasi seperti seed: semua layanan aktif,
 * bisaTurun per arah. Dipakai `scripts/cek-data.ts` dan `scripts/rute-landmark.ts` supaya pasangan landmark–titik
 * sama dengan yang dihitung seed (SPEC §6, KEPUTUSAN #12).
 */
import type { JenisTitik } from "../generated/prisma/enums.js";
import { koordinatPusatArea, kunciTitik, normalisasiBus, normalisasiKereta } from "./normalisasi.js";
import type { BusRiset, KaRiset, KoordinatTitik } from "./sumber.js";

export type KandidatData = {
  kunci: string;
  nama: string;
  jenis: JenisTitik;
  kota: string;
  lat: number | null;
  lng: number | null;
  koordinatPusatArea: boolean;
  dilayaniTurun: boolean;
};

export function kandidatRekomendasiDariData(kereta: KaRiset[], bus: BusRiset[], daftarKoordinat: KoordinatTitik[]): Map<string, KandidatData> {
  const koordinat = new Map(daftarKoordinat.map((k) => [kunciTitik(k), k]));
  const kandidat = new Map<string, KandidatData>();
  for (const l of [...kereta.flatMap(normalisasiKereta), ...bus.flatMap(normalisasiBus)]) {
    for (const r of l.rute) {
      const k = kunciTitik(r.titik);
      const ada = kandidat.get(k);
      if (ada) {
        ada.dilayaniTurun ||= r.bisaTurun;
        continue;
      }
      const c = koordinat.get(k);
      kandidat.set(k, {
        kunci: k,
        nama: r.titik.nama,
        jenis: r.titik.jenis,
        kota: r.titik.kota,
        lat: c?.lat ?? null,
        lng: c?.lng ?? null,
        koordinatPusatArea: koordinatPusatArea(c?.catatan ?? null),
        dilayaniTurun: r.bisaTurun,
      });
    }
  }
  return kandidat;
}
