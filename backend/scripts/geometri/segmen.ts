/**
 * Daftar segmen unik (pasangan titik berurutan) dari data riset untuk script geometri rute (SPEC §4.9).
 */
import type { JenisTransportasi } from "../../src/generated/prisma/enums.js";
import { kunciSegmen, kunciTitik, normalisasiBus, normalisasiKereta } from "../../src/seed/normalisasi.js";
import type { DataRiset } from "../../src/seed/sumber.js";

export type TitikTarget = { jenis: string; nama: string; kota: string; lat: number | null; lng: number | null };
export type SegmenTarget = { jenisTransportasi: JenisTransportasi; dari: TitikTarget; ke: TitikTarget };

/**
 * Pasangan titik berurutan dari rute arah DATA, satu per `kunciSegmen` (arah kebalikan memakai polyline yang dibalik).
 * Arah entri = arah kemunculan pertama; urutan = urutan kemunculan (kereta dulu, lalu bus), jadi deterministik.
 */
export function segmenUnik(data: DataRiset): SegmenTarget[] {
  const koordinat = new Map(data.koordinat.map((k) => [kunciTitik(k), k]));
  const titik = (t: { jenis: string; nama: string; kota: string }): TitikTarget => {
    const k = koordinat.get(kunciTitik(t));
    if (!k) throw new Error(`Titik ${kunciTitik(t)} tidak ada di koordinat-titik.json`);
    return { jenis: t.jenis, nama: t.nama, kota: t.kota, lat: k.lat, lng: k.lng };
  };
  const hasil = new Map<string, SegmenTarget>();
  const layananData = [...data.kereta.map(normalisasiKereta), ...data.bus.map(normalisasiBus)].map(([d]) => d);
  for (const l of layananData) {
    for (let i = 0; i + 1 < l.rute.length; i++) {
      const [a, b] = [l.rute[i]!.titik, l.rute[i + 1]!.titik];
      const k = kunciSegmen(a, b);
      if (!hasil.has(k)) hasil.set(k, { jenisTransportasi: l.jenis, dari: titik(a), ke: titik(b) });
    }
  }
  return [...hasil.values()];
}
