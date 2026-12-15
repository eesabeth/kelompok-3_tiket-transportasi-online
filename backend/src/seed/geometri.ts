/**
 * Geometri rute dari `data/geometri-rute.json` untuk RuteTitik.geometriKeBerikutnya (KEPUTUSAN #11, SPEC §4.9). Fungsi murni.
 */
import { balikPolyline } from "../lib/polyline.js";
import { kunciSegmen, kunciTitik } from "./normalisasi.js";
import type { SegmenGeometri } from "./sumber.js";

type KunciTitik = { jenis: string; nama: string; kota: string };

export function petaGeometri(segmen: SegmenGeometri[]): Map<string, SegmenGeometri> {
  return new Map(segmen.map((s) => [kunciSegmen(s.dari, s.ke), s]));
}

/**
 * Geometri per titik rute: indeks k = jalur titik k → k+1 (titik terakhir null).
 * Entri tercatat dengan arah terbalik → polyline dibalik. Entri gagal → null. Pasangan tanpa entri → null dan dicatat.
 */
export function geometriRute(rute: KunciTitik[], peta: Map<string, SegmenGeometri>): { geometri: (string | null)[]; tanpaEntri: string[] } {
  const tanpaEntri: string[] = [];
  const geometri = rute.map((a, k) => {
    const b = rute[k + 1];
    if (!b) return null;
    const s = peta.get(kunciSegmen(a, b));
    if (!s) {
      tanpaEntri.push(`${kunciTitik(a)} → ${kunciTitik(b)}`);
      return null;
    }
    if (s.polyline == null) return null;
    return kunciTitik(s.dari) === kunciTitik(a) ? s.polyline : balikPolyline(s.polyline);
  });
  return { geometri, tanpaEntri };
}
