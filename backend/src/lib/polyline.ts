/**
 * Encoded polyline (algoritma Google, presisi 5) dan penyederhanaan garis untuk geometri rute (KEPUTUSAN #11, SPEC §4.9).
 */
import { jarakKm } from "./haversine.js";

/** `[lat, lng]` */
export type LatLng = [number, number];

const FAKTOR = 1e5;
const METER_PER_DERAJAT = 111_195;

const bulat = (v: number) => Math.sign(v) * Math.round(Math.abs(v) * FAKTOR);

function encodeNilai(v: number): string {
  let n = v < 0 ? ~(v << 1) : v << 1;
  let s = "";
  while (n >= 0x20) {
    s += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
    n >>= 5;
  }
  return s + String.fromCharCode(n + 63);
}

export function encodePolyline(titik: LatLng[]): string {
  let s = "";
  let latSebelum = 0;
  let lngSebelum = 0;
  for (const [lat, lng] of titik) {
    const la = bulat(lat);
    const ln = bulat(lng);
    s += encodeNilai(la - latSebelum) + encodeNilai(ln - lngSebelum);
    latSebelum = la;
    lngSebelum = ln;
  }
  return s;
}

export function decodePolyline(s: string): LatLng[] {
  const hasil: LatLng[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const bacaNilai = () => {
    let geser = 0;
    let n = 0;
    let b: number;
    do {
      b = s.charCodeAt(i++) - 63;
      n |= (b & 0x1f) << geser;
      geser += 5;
    } while (b >= 0x20);
    return n & 1 ? ~(n >> 1) : n >> 1;
  };
  while (i < s.length) {
    lat += bacaNilai();
    lng += bacaNilai();
    hasil.push([lat / FAKTOR, lng / FAKTOR]);
  }
  return hasil;
}

export function balikPolyline(s: string): string {
  return encodePolyline(decodePolyline(s).reverse());
}

/** Jarak (meter) titik p ke ruas a–b pada proyeksi equirectangular lokal. */
function jarakKeRuasMeter(p: LatLng, a: LatLng, b: LatLng): number {
  const kos = Math.cos((a[0] * Math.PI) / 180);
  const xy = (q: LatLng) => [(q[1] - a[1]) * kos * METER_PER_DERAJAT, (q[0] - a[0]) * METER_PER_DERAJAT] as const;
  const [px, py] = xy(p);
  const [bx, by] = xy(b);
  const panjang2 = bx * bx + by * by;
  const t = panjang2 === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / panjang2));
  return Math.hypot(px - t * bx, py - t * by);
}

/** Douglas–Peucker (iteratif). Titik pertama dan terakhir selalu dipertahankan. */
export function sederhanakan(titik: LatLng[], toleransiMeter: number): LatLng[] {
  if (titik.length <= 2) return [...titik];
  const simpan = new Uint8Array(titik.length);
  simpan[0] = 1;
  simpan[titik.length - 1] = 1;
  const tumpukan: [number, number][] = [[0, titik.length - 1]];
  while (tumpukan.length > 0) {
    const [awal, akhir] = tumpukan.pop()!;
    let maks = -1;
    let indeks = -1;
    for (let i = awal + 1; i < akhir; i++) {
      const d = jarakKeRuasMeter(titik[i]!, titik[awal]!, titik[akhir]!);
      if (d > maks) {
        maks = d;
        indeks = i;
      }
    }
    if (indeks !== -1 && maks > toleransiMeter) {
      simpan[indeks] = 1;
      tumpukan.push([awal, indeks], [indeks, akhir]);
    }
  }
  return titik.filter((_, i) => simpan[i] === 1);
}

/** Jumlah jarak haversine (km) antar titik berurutan. */
export function panjangGarisKm(titik: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < titik.length; i++) {
    const [a, b] = [titik[i - 1]!, titik[i]!];
    total += jarakKm({ lat: a[0], lng: a[1] }, { lat: b[0], lng: b[1] })!;
  }
  return total;
}
