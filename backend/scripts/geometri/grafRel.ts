/**
 * Graf jaringan rel dari elemen OpenStreetMap (Overpass `out skel`), snap stasiun ke node rel, dan jalur terpendek (SPEC §4.9).
 */
import { jarakKm } from "../../src/lib/haversine.js";
import type { LatLng } from "../../src/lib/polyline.js";

export type OverpassElemen = { type: "node"; id: number; lat: number; lon: number } | { type: "way"; id: number; nodes: number[] };

export type GrafRel = {
  /** id node OSM per indeks */
  id: number[];
  lat: Float64Array;
  lng: Float64Array;
  /** tetangga per indeks: [indeks, bobot km][] */
  tetangga: [number, number][][];
  komponen: Int32Array;
  indeks: Map<number, number>;
  /** sel grid 0,01° → indeks node, untuk pencarian snap */
  grid: Map<string, number[]>;
};

export const RADIUS_SNAP_KM = 1;
const SEL = 0.01;
const kunciSel = (lat: number, lng: number) => `${Math.floor(lat / SEL)}|${Math.floor(lng / SEL)}`;
const jarak = (a: LatLng, b: LatLng) => jarakKm({ lat: a[0], lng: a[1] }, { lat: b[0], lng: b[1] })!;

export function bangunGrafRel(elemen: OverpassElemen[]): GrafRel {
  const nodeOsm = new Map<number, LatLng>();
  for (const e of elemen) if (e.type === "node") nodeOsm.set(e.id, [e.lat, e.lon]);

  const id: number[] = [];
  const indeks = new Map<number, number>();
  const ambilIndeks = (osm: number) => {
    let i = indeks.get(osm);
    if (i === undefined) {
      i = id.length;
      indeks.set(osm, i);
      id.push(osm);
    }
    return i;
  };
  const sisi: [number, number, number][] = [];
  for (const e of elemen) {
    if (e.type !== "way") continue;
    for (let k = 0; k + 1 < e.nodes.length; k++) {
      const a = nodeOsm.get(e.nodes[k]!);
      const b = nodeOsm.get(e.nodes[k + 1]!);
      if (!a || !b) continue;
      sisi.push([ambilIndeks(e.nodes[k]!), ambilIndeks(e.nodes[k + 1]!), jarak(a, b)]);
    }
  }

  const n = id.length;
  const lat = new Float64Array(n);
  const lng = new Float64Array(n);
  const grid = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const [la, ln] = nodeOsm.get(id[i]!)!;
    lat[i] = la;
    lng[i] = ln;
    const k = kunciSel(la, ln);
    const sel = grid.get(k);
    if (sel) sel.push(i);
    else grid.set(k, [i]);
  }
  const tetangga: [number, number][][] = Array.from({ length: n }, () => []);
  for (const [a, b, w] of sisi) {
    if (a === b) continue;
    tetangga[a]!.push([b, w]);
    tetangga[b]!.push([a, w]);
  }

  // Komponen terhubung (BFS)
  const komponen = new Int32Array(n).fill(-1);
  let nomor = 0;
  for (let mulai = 0; mulai < n; mulai++) {
    if (komponen[mulai] !== -1) continue;
    const antrean = [mulai];
    komponen[mulai] = nomor;
    while (antrean.length > 0) {
      const u = antrean.pop()!;
      for (const [v] of tetangga[u]!) {
        if (komponen[v] === -1) {
          komponen[v] = nomor;
          antrean.push(v);
        }
      }
    }
    nomor++;
  }
  return { id, lat, lng, tetangga, komponen, indeks, grid };
}

const koordinatNode = (g: GrafRel, i: number): LatLng => [g.lat[i]!, g.lng[i]!];

/** Node rel (id OSM) dalam radius dari titik, terurut jarak (lalu id). */
export function kandidatSnap(graf: GrafRel, titik: LatLng, radiusKm = RADIUS_SNAP_KM): { node: number; jarakKm: number }[] {
  const langkah = Math.ceil(radiusKm / (SEL * 100)) + 1;
  const [bLat, bLng] = [Math.floor(titik[0] / SEL), Math.floor(titik[1] / SEL)];
  const hasil: { node: number; jarakKm: number; i: number }[] = [];
  for (let dy = -langkah; dy <= langkah; dy++) {
    for (let dx = -langkah; dx <= langkah; dx++) {
      for (const i of graf.grid.get(`${bLat + dy}|${bLng + dx}`) ?? []) {
        const d = jarak(titik, koordinatNode(graf, i));
        if (d <= radiusKm) hasil.push({ node: graf.id[i]!, jarakKm: d, i });
      }
    }
  }
  return hasil.sort((a, b) => a.jarakKm - b.jarakKm || a.node - b.node).map(({ node, jarakKm }) => ({ node, jarakKm }));
}

/** Antrean prioritas biner kecil-dulu. */
class Antrean {
  private data: [number, number][] = [];
  get kosong() {
    return this.data.length === 0;
  }
  masuk(nilai: number, prioritas: number) {
    const d = this.data;
    d.push([nilai, prioritas]);
    let i = d.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (d[p]![1] <= d[i]![1]) break;
      [d[p], d[i]] = [d[i]!, d[p]!];
      i = p;
    }
  }
  keluar(): [number, number] {
    const d = this.data;
    const atas = d[0]!;
    const akhir = d.pop()!;
    if (d.length > 0) {
      d[0] = akhir;
      let i = 0;
      for (;;) {
        const [l, r] = [2 * i + 1, 2 * i + 2];
        let m = i;
        if (l < d.length && d[l]![1] < d[m]![1]) m = l;
        if (r < d.length && d[r]![1] < d[m]![1]) m = r;
        if (m === i) break;
        [d[m], d[i]] = [d[i]!, d[m]!];
        i = m;
      }
    }
    return atas;
  }
}

/** A* dengan heuristik haversine (bobot sisi = haversine, jadi heuristiknya admissible). */
function aBintang(graf: GrafRel, asal: number, tujuan: number): { indeks: number[]; panjangKm: number } | null {
  const target = koordinatNode(graf, tujuan);
  const g = new Map<number, number>([[asal, 0]]);
  const dari = new Map<number, number>();
  const selesai = new Set<number>();
  const antrean = new Antrean();
  antrean.masuk(asal, jarak(koordinatNode(graf, asal), target));
  while (!antrean.kosong) {
    const [u] = antrean.keluar();
    if (selesai.has(u)) continue;
    if (u === tujuan) {
      const jalur = [u];
      for (let x = u; dari.has(x); ) {
        x = dari.get(x)!;
        jalur.push(x);
      }
      return { indeks: jalur.reverse(), panjangKm: g.get(u)! };
    }
    selesai.add(u);
    const gu = g.get(u)!;
    for (const [v, w] of graf.tetangga[u]!) {
      if (selesai.has(v)) continue;
      const calon = gu + w;
      if (calon < (g.get(v) ?? Infinity)) {
        g.set(v, calon);
        dari.set(v, u);
        antrean.masuk(v, calon + jarak(koordinatNode(graf, v), target));
      }
    }
  }
  return null;
}

/**
 * Jalur rel dari titik a ke b: snap keduanya ke node dalam radius 1 km di komponen graf yang sama
 * (jumlah jarak snap terkecil), lalu jalur terpendek.
 */
export function jalurRel(graf: GrafRel, a: LatLng, b: LatLng): { titik: LatLng[]; panjangKm: number } | { gagal: string } {
  const ka = kandidatSnap(graf, a);
  const kb = kandidatSnap(graf, b);
  if (ka.length === 0) return { gagal: "tidak ada node rel dalam 1 km dari titik asal" };
  if (kb.length === 0) return { gagal: "tidak ada node rel dalam 1 km dari titik tujuan" };
  const terdekatPerKomponen = (k: { node: number; jarakKm: number }[]) => {
    const m = new Map<number, { node: number; jarakKm: number }>();
    for (const x of k) {
      const c = graf.komponen[graf.indeks.get(x.node)!]!;
      if (!m.has(c)) m.set(c, x);
    }
    return m;
  };
  const pa = terdekatPerKomponen(ka);
  const pb = terdekatPerKomponen(kb);
  let terbaik: { a: number; b: number; skor: number } | null = null;
  for (const [c, x] of pa) {
    const y = pb.get(c);
    if (y && (!terbaik || x.jarakKm + y.jarakKm < terbaik.skor)) terbaik = { a: x.node, b: y.node, skor: x.jarakKm + y.jarakKm };
  }
  if (!terbaik) return { gagal: "node rel terdekat kedua titik tidak terhubung (komponen graf berbeda)" };
  if (terbaik.a === terbaik.b) return { gagal: "kedua titik ter-snap ke node rel yang sama" };
  const hasil = aBintang(graf, graf.indeks.get(terbaik.a)!, graf.indeks.get(terbaik.b)!);
  if (!hasil) return { gagal: "tidak ada jalur rel antar kedua titik" };
  return { titik: hasil.indeks.map((i) => koordinatNode(graf, i)), panjangKm: hasil.panjangKm };
}
