/** Geometri peta rute (SPEC §7.1, KEPUTUSAN #9, #11). Tanpa Leaflet supaya bisa dites di Node. */

/** Teks atribusi tile OSM (wajib, SPEC §7.1); di sini supaya bisa dipakai tanpa memuat Leaflet. */
export const ATRIBUSI_OSM_TEKS = "© OpenStreetMap contributors";

export type Posisi = [number, number];

export type TitikPeta = { urutan: number; nama: string; lat: number | null; lng: number | null; geometriKeBerikutnya: string | null };

export type PotonganGaris = { titik: Posisi[]; lurus: boolean; penumpang: boolean };

export type PeranPenanda = "asal" | "tujuan" | "penumpang" | "lain";
export type Penanda = { urutan: number; nama: string; posisi: Posisi; peran: PeranPenanda };

export type GarisRute = {
  potongan: PotonganGaris[];
  penanda: Penanda[];
  asal: Posisi | null;
  tujuan: Posisi | null;
  tanpaKoordinat: number;
  adaGarisLurus: boolean;
};

/** Decode encoded polyline Google presisi 5 (algoritme sama dengan backend/src/lib/polyline.ts). */
export function decodePolyline(s: string): Posisi[] {
  const hasil: Posisi[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const bacaAngka = () => {
    let hasilAngka = 0;
    let geser = 0;
    let b: number;
    do {
      b = s.charCodeAt(i++) - 63;
      hasilAngka |= (b & 0x1f) << geser;
      geser += 5;
    } while (b >= 0x20); // di luar batas: charCodeAt → NaN, loop berhenti
    return hasilAngka & 1 ? ~(hasilAngka >> 1) : hasilAngka >> 1;
  };
  while (i < s.length) {
    lat += bacaAngka();
    lng += bacaAngka();
    hasil.push([lat / 1e5, lng / 1e5]);
  }
  return hasil;
}

type Jangkar = TitikPeta & { lat: number; lng: number };
const berkoordinat = (t: TitikPeta): t is Jangkar => t.lat !== null && t.lng !== null;

/**
 * Garis rute per segmen. Jangkar = titik berkoordinat, berurutan. Pasangan jangkar (a, b) yang bersebelahan
 * dan punya geometri → polyline hasil decode; selain itu garis lurus [a, b]. Kurang dari 2 jangkar → null.
 */
export function garisRute(titik: TitikPeta[], asalUrutan: number, tujuanUrutan: number): GarisRute | null {
  const urut = [...titik].sort((x, y) => x.urutan - y.urutan);
  const jangkar = urut.filter(berkoordinat);
  if (jangkar.length < 2) return null;

  const potongan: PotonganGaris[] = [];
  for (let k = 0; k + 1 < jangkar.length; k++) {
    const a = jangkar[k];
    const b = jangkar[k + 1];
    const penumpang = asalUrutan <= a.urutan && b.urutan <= tujuanUrutan;
    const geometri = b.urutan === a.urutan + 1 && a.geometriKeBerikutnya ? decodePolyline(a.geometriKeBerikutnya) : [];
    if (geometri.length >= 2) potongan.push({ titik: geometri, lurus: false, penumpang });
    else
      potongan.push({
        titik: [
          [a.lat, a.lng],
          [b.lat, b.lng],
        ],
        lurus: true,
        penumpang,
      });
  }

  const peran = (u: number): PeranPenanda =>
    u === asalUrutan ? "asal" : u === tujuanUrutan ? "tujuan" : u > asalUrutan && u < tujuanUrutan ? "penumpang" : "lain";
  const posisiDari = (u: number): Posisi | null => {
    const t = jangkar.find((j) => j.urutan === u);
    return t ? [t.lat, t.lng] : null;
  };

  return {
    potongan,
    penanda: jangkar.map((j) => ({ urutan: j.urutan, nama: j.nama, posisi: [j.lat, j.lng], peran: peran(j.urutan) })),
    asal: posisiDari(asalUrutan),
    tujuan: posisiDari(tujuanUrutan),
    tanpaKoordinat: urut.length - jangkar.length,
    adaGarisLurus: potongan.some((p) => p.lurus),
  };
}
