/**
 * Pemeriksa data riset (`data/*.json`). Cetak `OK` (exit 0) atau daftar masalah (exit 1).
 *
 *   npx tsx scripts/cek-data.ts             pemeriksaan
 *   npx tsx scripts/cek-data.ts --wilayah   + tabel kota → wilayah → jumlah titik
 *   npx tsx scripts/cek-data.ts --landmark  + pratinjau titik rekomendasi per landmark (SPEC §6)
 *   npx tsx scripts/cek-data.ts --kerangka-koordinat   tulis kerangka data/koordinat-titik.json (semua null) kalau belum ada
 *
 * data/geometri-rute.json tidak diriset manual: dibuat `npx tsx scripts/geometri-rute.ts` (SPEC §4.9) dan hanya diperiksa di sini.
 * Juga memeriksa docs/ERD.md terhadap backend/prisma/schema.prisma (model, kolom, tipe, nullable, enum; lihat scripts/cekErd.ts)
 * dan salinan diagram ERD di README.md terhadap docs/ERD.md.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BATAS_RUTE_JALAN_KAKI_KM, pilihRekomendasi, kelompokTitik } from "../src/domain/rekomendasiTurun.js";
import type { JenisTitik } from "../src/generated/prisma/enums.js";
import { jarakGarisLurusKm, jarakKm } from "../src/lib/haversine.js";
import { decodePolyline } from "../src/lib/polyline.js";
import { wilayahDariKota } from "../src/lib/wilayah.js";
import { koordinatPusatArea, kunciSegmen, kunciTitik as kunciTitikSeed, normalisasiBus, normalisasiKereta } from "../src/seed/normalisasi.js";
import { kandidatRekomendasiDariData } from "../src/seed/kandidatData.js";
import { kunciRuteLandmark } from "../src/seed/landmark.js";
import { periksaErd, periksaErdReadme } from "./cekErd.js";
import type { BusRiset, GeometriRute, KaRiset, KoordinatTitik, LandmarkRiset, RuteLandmark } from "../src/seed/sumber.js";

const opsi = new Set(process.argv.slice(2));

const DIR_DATA = resolve(dirname(fileURLToPath(import.meta.url)), "../../data");

function bacaJson<T>(nama: string): T {
  return JSON.parse(readFileSync(resolve(DIR_DATA, nama), "utf8")) as T;
}

type Pemberhentian = { urutan: number | null; stasiun: string; kode: string; kota: string };
type Ka = { nama: string; pemberhentian: Pemberhentian[] };
type TitikBus = { urutan: number | null; nama: string; jenis: string; kota: string; naik: boolean; turun: boolean };
type LayananBus = { po: string; nama_layanan: string; titik: TitikBus[]; contoh_jadwal: { berangkat: string; tiba: string } };

const dataKereta = bacaJson<{ ka: Ka[] }>("rute-kereta.json");
const dataBus = bacaJson<{ layanan: LayananBus[] }>("rute-bus.json");

const masalah: string[] = [];

/** Rute generik untuk pemeriksaan bersama KA dan bus. */
type Rute = { label: string; titik: { urutan: number | null; nama: string; kota: string }[] };
const semuaRute: Rute[] = [
  ...dataKereta.ka.map((ka) => ({
    label: `KA ${ka.nama}`,
    titik: ka.pemberhentian.map((p) => ({ urutan: p.urutan, nama: p.stasiun, kota: p.kota })),
  })),
  ...dataBus.layanan.map((l) => ({
    label: `Bus ${l.nama_layanan}`,
    titik: l.titik.map((t) => ({ urutan: t.urutan, nama: t.nama, kota: t.kota })),
  })),
];

for (const rute of semuaRute) {
  // (a) Terminal Cicaheum sudah diganti (SPEC §4.1)
  for (const t of rute.titik) {
    if (t.nama === "Terminal Cicaheum") masalah.push(`${rute.label}: masih memakai "Terminal Cicaheum"`);
  }
  // (b) urutan 1..n berurutan tanpa null
  const urutan = rute.titik.map((t) => t.urutan);
  if (urutan.some((u) => u === null)) {
    masalah.push(`${rute.label}: urutan null`);
  } else if (!urutan.every((u, i) => u === i + 1)) {
    masalah.push(`${rute.label}: urutan bukan 1..${urutan.length} berurutan (${urutan.join(",")})`);
  }
  // (c) kota tidak kosong
  for (const t of rute.titik) {
    if (!t.kota || t.kota.trim() === "") masalah.push(`${rute.label}: kota kosong untuk "${t.nama}"`);
  }
  // (d) tidak ada titik ganda dalam satu rute
  const dilihat = new Set<string>();
  for (const t of rute.titik) {
    const kunci = `${t.nama}|${t.kota}`;
    if (dilihat.has(kunci)) masalah.push(`${rute.label}: titik ganda "${t.nama}"`);
    dilihat.add(kunci);
  }
}

/** Titik unik dengan kunci (jenis, nama, kota), seperti di database (SPEC §4.3). */
type TitikUnik = { jenis: string; nama: string; kota: string };
const kunciTitik = (t: TitikUnik) => `${t.jenis}|${t.nama}|${t.kota}`;
const titikUnik = new Map<string, TitikUnik>();
for (const ka of dataKereta.ka) {
  for (const p of ka.pemberhentian) {
    const t = { jenis: "STASIUN", nama: p.stasiun, kota: p.kota };
    titikUnik.set(kunciTitik(t), t);
  }
}
for (const l of dataBus.layanan) {
  for (const t of l.titik) {
    const u = { jenis: t.jenis, nama: t.nama, kota: t.kota };
    titikUnik.set(kunciTitik(u), u);
  }
}

// Wilayah: setiap kota (kecuali "Belum diketahui") harus punya wilayah (SPEC §4.3)
const perKota = new Map<string, number>();
for (const t of titikUnik.values()) perKota.set(t.kota, (perKota.get(t.kota) ?? 0) + 1);
for (const kota of perKota.keys()) {
  if (wilayahDariKota(kota) === null && kota !== "Belum diketahui") masalah.push(`kota "${kota}" tidak punya wilayah`);
}
if (opsi.has("--wilayah")) {
  const baris = [...perKota.entries()]
    .map(([kota, n]) => ({ kota, wilayah: wilayahDariKota(kota) ?? "(null)", n }))
    .sort((a, b) => a.wilayah.localeCompare(b.wilayah) || a.kota.localeCompare(b.kota));
  console.log("kota → wilayah → jumlah titik");
  for (const b of baris) console.log(`${b.kota.padEnd(24)} → ${b.wilayah.padEnd(14)} → ${b.n}`);
  console.log(`${perKota.size} kota, ${new Set(baris.map((b) => b.wilayah)).size} wilayah, ${titikUnik.size} titik unik\n`);
}

// Koordinat titik (SPEC §4.3, KEPUTUSAN #9)
type EntriKoordinat = TitikUnik & { lat: number | null; lng: number | null; sumber: string | null; catatan: string | null };
const FILE_KOORDINAT = resolve(DIR_DATA, "koordinat-titik.json");
if (opsi.has("--kerangka-koordinat") && !existsSync(FILE_KOORDINAT)) {
  const kerangka = {
    titik: [...titikUnik.values()].map((t) => ({ ...t, lat: null, lng: null, sumber: null, catatan: null })),
  };
  writeFileSync(FILE_KOORDINAT, JSON.stringify(kerangka, null, 2) + "\n");
  console.log(`kerangka koordinat ditulis: ${kerangka.titik.length} titik`);
}
if (!existsSync(FILE_KOORDINAT)) {
  masalah.push("data/koordinat-titik.json belum ada (jalankan dengan --kerangka-koordinat)");
} else {
  const daftar = bacaJson<{ titik: EntriKoordinat[] }>("koordinat-titik.json").titik;
  const hitung = new Map<string, number>();
  for (const e of daftar) hitung.set(kunciTitik(e), (hitung.get(kunciTitik(e)) ?? 0) + 1);
  // (a) tepat satu entri per titik unik, tanpa entri yatim
  for (const [k] of titikUnik) {
    const n = hitung.get(k) ?? 0;
    if (n !== 1) masalah.push(`koordinat: ${n} entri untuk titik ${k} (harus tepat 1)`);
  }
  for (const k of hitung.keys()) if (!titikUnik.has(k)) masalah.push(`koordinat: entri tanpa pasangan di data rute: ${k}`);
  let berkoordinat = 0;
  const belum: string[] = [];
  for (const e of daftar) {
    const label = kunciTitik(e);
    if (e.lat === null && e.lng === null) {
      // (d) entri null wajib menjelaskan alasannya
      if (!e.catatan || e.catatan.trim() === "") belum.push(label);
      continue;
    }
    // (b) keduanya terisi dan berada di Pulau Jawa
    if (typeof e.lat !== "number" || typeof e.lng !== "number") {
      masalah.push(`koordinat: ${label} hanya salah satu dari lat/lng yang terisi`);
      continue;
    }
    if (e.lat < -9 || e.lat > -5.5 || e.lng < 105 || e.lng > 115) {
      masalah.push(`koordinat: ${label} di luar Pulau Jawa (${e.lat}, ${e.lng})`);
    }
    // (c) entri berkoordinat wajib punya sumber URL
    if (!e.sumber || !/^https?:\/\//.test(e.sumber)) masalah.push(`koordinat: ${label} tanpa sumber URL`);
    berkoordinat++;
  }
  if (belum.length > 0) {
    masalah.push(`koordinat: ${belum.length} entri null tanpa catatan (belum diriset):`);
    for (const b of belum) masalah.push(`  ${b}`);
  }
  console.log(`koordinat: ${berkoordinat}/${titikUnik.size}`);
}

// Durasi relasi (SPEC §4.5, KEPUTUSAN #10 P3)
type EntriDurasi = { durasiMenit: unknown; sumber: string | null; catatan: string | null };
const FILE_DURASI = resolve(DIR_DATA, "durasi-relasi.json");
const kaDenganJadwal = new Set(bacaJson<{ kereta: { ka: string }[] }>("jadwal-contoh.json").kereta.map((j) => j.ka));
const kaPerluDurasi = dataKereta.ka.map((k) => k.nama).filter((n) => !kaDenganJadwal.has(n));
const busPerluDurasi = dataBus.layanan.filter((l) => l.contoh_jadwal.tiba.trim() === "").map((l) => l.nama_layanan);
const durasi = existsSync(FILE_DURASI)
  ? bacaJson<{ kereta: (EntriDurasi & { ka: string })[]; bus: (EntriDurasi & { nama_layanan: string })[] }>("durasi-relasi.json")
  : { kereta: [], bus: [] };
if (!existsSync(FILE_DURASI)) masalah.push("data/durasi-relasi.json belum ada");
function cekDurasi(jenis: string, perlu: string[], entri: (EntriDurasi & { nama: string })[]) {
  const ada = new Map<string, number>();
  for (const e of entri) ada.set(e.nama, (ada.get(e.nama) ?? 0) + 1);
  const belum = perlu.filter((n) => !ada.has(n));
  if (belum.length > 0) {
    masalah.push(`durasi ${jenis}: ${belum.length} belum ada:`);
    for (const n of belum) masalah.push(`  ${n}`);
  }
  for (const [n, jml] of ada) {
    if (!perlu.includes(n)) masalah.push(`durasi ${jenis}: entri tidak diperlukan/tidak cocok: ${n}`);
    if (jml > 1) masalah.push(`durasi ${jenis}: entri ganda: ${n}`);
  }
  for (const e of entri) {
    if (!Number.isInteger(e.durasiMenit) || (e.durasiMenit as number) < 60 || (e.durasiMenit as number) > 1800) {
      masalah.push(`durasi ${jenis}: ${e.nama} durasiMenit harus bilangan bulat 60–1800 (${String(e.durasiMenit)})`);
    }
    const bersumber = typeof e.sumber === "string" && /^https?:\/\//.test(e.sumber);
    const perkiraan = typeof e.catatan === "string" && e.catatan.includes("perkiraan");
    if (!bersumber && !perkiraan) masalah.push(`durasi ${jenis}: ${e.nama} tanpa sumber URL dan tanpa label "perkiraan"`);
  }
  console.log(`durasi ${jenis}: ${entri.length}/${perlu.length}`);
}
cekDurasi("kereta", kaPerluDurasi, durasi.kereta.map((e) => ({ ...e, nama: e.ka })));
cekDurasi("bus", busPerluDurasi, durasi.bus.map((e) => ({ ...e, nama: e.nama_layanan })));

// Landmark (SPEC §6): koordinat bersumber; titik rekomendasi dihitung dengan aturan seed (pilihRekomendasi).
const FILE_LANDMARK = resolve(DIR_DATA, "landmark.json");
const SUMBER_LANDMARK = /^https:\/\/([a-z]+\.)?(wikipedia\.org|wikidata\.org|openstreetmap\.org)\//;
/** Kategori landmark yang dikenal (SPEC §6, KEPUTUSAN #14). */
const KATEGORI_LANDMARK = ["Kampus", "Taman", "Alun-alun", "Mal", "Museum", "Rumah sakit", "Wisata", "Pusat kota", "Pelabuhan"];
if (!existsSync(FILE_LANDMARK)) {
  masalah.push("data/landmark.json belum ada");
} else {
  const daftarLandmark = bacaJson<{ landmark: LandmarkRiset[] }>("landmark.json").landmark;
  // Kandidat dari data riset, dinormalisasi seperti seed (semua layanan aktif; bisaTurun per arah).
  const kandidat = kandidatRekomendasiDariData(
    bacaJson<{ ka: KaRiset[] }>("rute-kereta.json").ka,
    bacaJson<{ layanan: BusRiset[] }>("rute-bus.json").layanan,
    bacaJson<{ titik: KoordinatTitik[] }>("koordinat-titik.json").titik,
  );
  const namaDilihat = new Set<string>();
  const pasanganTerpilih = new Set<string>();
  const pratinjau: string[] = [];
  for (const lm of daftarLandmark) {
    const label = `landmark "${lm.nama}"`;
    for (const f of ["nama", "kota", "kategori"] as const) {
      if (typeof lm[f] !== "string" || lm[f].trim() === "") masalah.push(`${label}: ${f} kosong`);
    }
    if (!KATEGORI_LANDMARK.includes(lm.kategori)) masalah.push(`${label}: kategori "${lm.kategori}" tidak dikenal (${KATEGORI_LANDMARK.join(", ")})`);
    if (lm.catatan !== undefined && (typeof lm.catatan !== "string" || lm.catatan.trim() === "")) masalah.push(`${label}: catatan harus teks`);
    if (namaDilihat.has(lm.nama)) masalah.push(`${label}: nama ganda`);
    namaDilihat.add(lm.nama);
    if (!Array.isArray(lm.alias) || lm.alias.some((a) => typeof a !== "string" || a.trim() === "")) masalah.push(`${label}: alias harus array string tidak kosong`);
    if (typeof lm.sumber !== "string" || !SUMBER_LANDMARK.test(lm.sumber)) masalah.push(`${label}: sumber harus URL Wikipedia/Wikidata/OpenStreetMap (${String(lm.sumber)})`);
    if (lm.lat === null && lm.lng === null) {
      // boleh, tetapi tidak akan punya rekomendasi
    } else if (typeof lm.lat !== "number" || typeof lm.lng !== "number") {
      masalah.push(`${label}: hanya salah satu dari lat/lng yang terisi`);
    } else if (lm.lat < -9 || lm.lat > -5.5 || lm.lng < 105 || lm.lng > 115) {
      masalah.push(`${label}: di luar Pulau Jawa (${lm.lat}, ${lm.lng})`);
    }
    const rekomendasi = pilihRekomendasi(lm, [...kandidat.values()]);
    for (const r of rekomendasi) pasanganTerpilih.add(kunciRuteLandmark(lm.nama, r.titik));
    const terpilih = new Set(rekomendasi.map((r) => r.titik.kunci));
    for (const k of lm.keterangan ?? []) {
      const kunci = kunciTitikSeed(k);
      if (typeof k.teks !== "string" || k.teks.trim() === "") masalah.push(`${label}: keterangan ${kunci} tanpa teks`);
      else if (/\d\s*km\b/i.test(k.teks)) masalah.push(`${label}: keterangan ${kunci} memuat jarak ("km")`);
      if (typeof k.sumber !== "string" || !/^https?:\/\//.test(k.sumber)) masalah.push(`${label}: keterangan ${kunci} tanpa sumber URL`);
      if (!kandidat.has(kunci)) masalah.push(`${label}: keterangan untuk titik yang tidak ada di data rute: ${kunci}`);
      else if (!terpilih.has(kunci)) masalah.push(`${label}: keterangan untuk titik yang tidak terpilih sebagai rekomendasi: ${kunci}`);
    }
    const pertama = (kel: "STASIUN" | "BUS") => {
      const r = rekomendasi.find((x) => kelompokTitik(x.titik.jenis) === kel);
      return r ? `${r.titik.nama} ${jarakGarisLurusKm(lm, r.titik)} km` : "-";
    };
    pratinjau.push(`${lm.nama.padEnd(44)} ${String(rekomendasi.length).padStart(2)} | ${pertama("STASIUN").padEnd(32)} | ${pertama("BUS")}`);
  }
  if (opsi.has("--landmark")) {
    console.log("landmark | jumlah | stasiun pertama | terminal/agen/pool pertama");
    for (const p of pratinjau) console.log(p);
  }
  const hitung = (f: (l: LandmarkRiset) => string) =>
    [...daftarLandmark.reduce((m, l) => m.set(f(l), (m.get(f(l)) ?? 0) + 1), new Map<string, number>())]
      .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "id"))
      .map(([k, n]) => `${k} ${n}`)
      .join(", ");
  console.log(`landmark: ${daftarLandmark.length}`);

  // Rute jalan landmark → titik (KEPUTUSAN #12): tepat satu entri per pasangan terpilih, tanpa entri basi.
  const FILE_RUTE_LANDMARK = resolve(DIR_DATA, "rute-landmark.json");
  if (!existsSync(FILE_RUTE_LANDMARK)) {
    masalah.push("data/rute-landmark.json belum ada (jalankan npx tsx scripts/rute-landmark.ts)");
  } else {
    const daftarRute = bacaJson<RuteLandmark>("rute-landmark.json").rute;
    const jumlahPerKunci = new Map<string, number>();
    for (const r of daftarRute) {
      const kunci = kunciRuteLandmark(r.landmark, r.titik);
      jumlahPerKunci.set(kunci, (jumlahPerKunci.get(kunci) ?? 0) + 1);
      if (!pasanganTerpilih.has(kunci)) masalah.push(`rute landmark: entri untuk pasangan yang tidak terpilih (jalankan ulang scripts/rute-landmark.ts): ${kunci}`);
      if (r.polyline !== null) {
        if (typeof r.jarakJalanKm !== "number" || r.jarakJalanKm <= 0) masalah.push(`rute landmark ${kunci}: jarakJalanKm tidak valid`);
        if (typeof r.durasiMenit !== "number" || !Number.isInteger(r.durasiMenit) || r.durasiMenit < 0) masalah.push(`rute landmark ${kunci}: durasiMenit tidak valid`);
        if (typeof r.sumber !== "string" || !r.sumber.startsWith("https://router.project-osrm.org/")) masalah.push(`rute landmark ${kunci}: sumber harus URL OSRM`);
        if (decodePolyline(r.polyline).length < 2) masalah.push(`rute landmark ${kunci}: polyline kurang dari 2 titik`);
      } else if (typeof r.catatan !== "string" || r.catatan.trim() === "") {
        masalah.push(`rute landmark ${kunci}: entri gagal tanpa alasan di catatan`);
      }
      // Rute jalan kaki (KEPUTUSAN #14): wajib ada untuk pasangan ≤ 1,5 km garis lurus, tidak boleh ada untuk yang lain.
      const perluKaki = typeof r.garisLurusKm === "number" && r.garisLurusKm <= BATAS_RUTE_JALAN_KAKI_KM;
      const k = r.jalanKaki ?? null;
      if (perluKaki && !k) masalah.push(`rute landmark ${kunci}: garis lurus ${r.garisLurusKm} km ≤ ${BATAS_RUTE_JALAN_KAKI_KM} km tetapi jalanKaki kosong (jalankan scripts/rute-landmark.ts)`);
      if (!perluKaki && k) masalah.push(`rute landmark ${kunci}: jalanKaki hanya untuk garis lurus ≤ ${BATAS_RUTE_JALAN_KAKI_KM} km`);
      if (k && k.polyline !== null) {
        if (typeof k.jarakKm !== "number" || k.jarakKm <= 0) masalah.push(`rute landmark ${kunci}: jalanKaki.jarakKm tidak valid`);
        if (typeof k.durasiMenit !== "number" || !Number.isInteger(k.durasiMenit) || k.durasiMenit < 0) masalah.push(`rute landmark ${kunci}: jalanKaki.durasiMenit tidak valid`);
        if (typeof k.sumber !== "string" || !k.sumber.startsWith("https://routing.openstreetmap.de/routed-foot/")) masalah.push(`rute landmark ${kunci}: jalanKaki.sumber harus URL OSRM FOSSGIS routed-foot`);
        if (decodePolyline(k.polyline).length < 2) masalah.push(`rute landmark ${kunci}: jalanKaki.polyline kurang dari 2 titik`);
      } else if (k && (typeof k.catatan !== "string" || k.catatan.trim() === "")) {
        masalah.push(`rute landmark ${kunci}: jalanKaki gagal tanpa alasan di catatan`);
      }
    }
    for (const kunci of pasanganTerpilih) {
      const n = jumlahPerKunci.get(kunci) ?? 0;
      if (n !== 1) masalah.push(`rute landmark: pasangan ${kunci} punya ${n} entri (harus 1; jalankan scripts/rute-landmark.ts)`);
    }
    console.log(`rute landmark: ${daftarRute.filter((r) => r.polyline !== null).length}/${daftarRute.length} berhasil (${pasanganTerpilih.size} pasangan terpilih)`);
    const kaki = daftarRute.filter((r) => r.jalanKaki);
    console.log(`rute jalan kaki: ${kaki.filter((r) => r.jalanKaki!.polyline !== null).length}/${kaki.length} berhasil (garis lurus ≤ ${BATAS_RUTE_JALAN_KAKI_KM} km)`);
  }
  if (opsi.has("--landmark")) {
    console.log(`  per wilayah: ${hitung((l) => wilayahDariKota(l.kota) ?? l.kota)}`);
    console.log(`  per kategori: ${hitung((l) => l.kategori)}`);
  }
}

// Geometri rute (KEPUTUSAN #11, SPEC §4.9): hasil script, diperiksa kelengkapan dan kewajarannya
const FILE_GEOMETRI = resolve(DIR_DATA, "geometri-rute.json");
const UJUNG_MAKS_KM = 1.5;
if (!existsSync(FILE_GEOMETRI)) {
  masalah.push("data/geometri-rute.json belum ada (jalankan npx tsx scripts/geometri-rute.ts)");
} else if (existsSync(FILE_KOORDINAT)) {
  const geometri = bacaJson<GeometriRute>("geometri-rute.json");
  const koordinatGeo = new Map(bacaJson<{ titik: KoordinatTitik[] }>("koordinat-titik.json").titik.map((k) => [kunciTitikSeed(k), k]));
  const pasangan = new Map<string, string>();
  const layananGeo = [...bacaJson<{ ka: KaRiset[] }>("rute-kereta.json").ka.map(normalisasiKereta), ...bacaJson<{ layanan: BusRiset[] }>("rute-bus.json").layanan.map(normalisasiBus)].flat();
  for (const l of layananGeo) {
    for (let i = 0; i + 1 < l.rute.length; i++) {
      const [a, b] = [l.rute[i]!.titik, l.rute[i + 1]!.titik];
      pasangan.set(kunciSegmen(a, b), `${l.nama}: ${a.nama} → ${b.nama}`);
    }
  }
  const jumlahEntri = new Map<string, number>();
  let berhasil = 0;
  for (const g of geometri.segmen) {
    const k = kunciSegmen(g.dari, g.ke);
    const label = `geometri ${g.dari.nama} → ${g.ke.nama}`;
    jumlahEntri.set(k, (jumlahEntri.get(k) ?? 0) + 1);
    if (!pasangan.has(k)) masalah.push(`${label}: entri tanpa pasangan di data rute`);
    if (g.polyline == null) {
      if (!g.catatan || g.catatan.trim() === "") masalah.push(`${label}: gagal tanpa catatan alasan`);
      continue;
    }
    berhasil++;
    if (!g.sumber || !/^https?:\/\//.test(g.sumber)) masalah.push(`${label}: tanpa sumber URL`);
    const titik = decodePolyline(g.polyline);
    if (titik.length < 2) {
      masalah.push(`${label}: polyline kurang dari 2 titik`);
      continue;
    }
    for (const [ujung, t] of [["awal", g.dari], ["akhir", g.ke]] as const) {
      const k2 = koordinatGeo.get(kunciTitikSeed(t));
      const p2 = ujung === "awal" ? titik[0]! : titik.at(-1)!;
      const d = k2 ? jarakKm(k2, { lat: p2[0], lng: p2[1] }) : null;
      if (d == null) masalah.push(`${label}: berpolyline padahal ${t.nama} tanpa koordinat`);
      else if (d > UJUNG_MAKS_KM) masalah.push(`${label}: titik ${ujung} polyline ${d.toFixed(2)} km dari koordinat ${t.nama} (maks ${UJUNG_MAKS_KM} km)`);
    }
  }
  for (const [k, label] of pasangan) {
    const n = jumlahEntri.get(k) ?? 0;
    if (n !== 1) masalah.push(`geometri: ${n} entri untuk pasangan ${label} (harus tepat 1)`);
  }
  console.log(`geometri: ${berhasil}/${geometri.segmen.length} segmen berpolyline`);
}

// ERD (docs/ERD.md) harus sama dengan schema.prisma: model/kolom baru wajib ikut didokumentasikan.
{
  const akar = resolve(DIR_DATA, "..");
  const erd = readFileSync(resolve(akar, "docs/ERD.md"), "utf8");
  const masalahErd = [
    ...periksaErd(readFileSync(resolve(akar, "backend/prisma/schema.prisma"), "utf8"), erd),
    ...periksaErdReadme(readFileSync(resolve(akar, "README.md"), "utf8"), erd),
  ];
  masalah.push(...masalahErd);
  console.log(`ERD: ${masalahErd.length === 0 ? "sama dengan schema.prisma (salinan di README.md juga sama)" : `${masalahErd.length} perbedaan`}`);
}

if (masalah.length === 0) {
  console.log("OK");
} else {
  console.log(`${masalah.length} masalah:`);
  for (const m of masalah) console.log(`- ${m}`);
  process.exit(1);
}
