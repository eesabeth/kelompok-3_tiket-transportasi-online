/**
 * Geometri rute (KEPUTUSAN #11, SPEC §4.9): hitung SEKALI saat development, tulis ke data/geometri-rute.json.
 *
 *   cd backend && npx tsx scripts/geometri-rute.ts
 *
 * - BUS: OSRM demo (profil driving), ≤ 1 permintaan/detik, cache di backend/.cache/geometri/osrm/.
 * - KERETA: jaringan railway=rail Pulau Jawa dari Overpass (sekali, cache), graf, snap ≤ 1 km, jalur terpendek.
 * - Polyline disederhanakan ±20 m. Segmen gagal → polyline null + alasan di catatan.
 * Aplikasi dan seed tidak menjalankan script ini.
 */
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { jarakGarisLurusKm } from "../src/lib/haversine.js";
import { encodePolyline, sederhanakan, type LatLng } from "../src/lib/polyline.js";
import { tanggalWIB } from "../src/lib/waktu.js";
import { bacaDataRiset, type GeometriRute, type SegmenGeometri } from "../src/seed/sumber.js";
import { bangunGrafRel, jalurRel, RADIUS_SNAP_KM, type GrafRel } from "./geometri/grafRel.js";
import { ambilJaringanRel, KlienOsrm, KUERI_OVERPASS, type JaringanRel } from "./geometri/layananLuar.js";
import { segmenUnik } from "./geometri/segmen.js";

const DIR_DATA = resolve(dirname(fileURLToPath(import.meta.url)), "../../data");
const FILE_HASIL = resolve(DIR_DATA, "geometri-rute.json");
const TOLERANSI_M = 20;
const AMBANG_CURIGA = 2;

const satuDesimal = (n: number) => Math.round(n * 10) / 10;
const label = (s: { dari: { nama: string }; ke: { nama: string } }) => `${s.dari.nama} → ${s.ke.nama}`;

async function main() {
  const data = bacaDataRiset(DIR_DATA);
  const target = segmenUnik(data);
  console.log(`Segmen unik: ${target.length} (KERETA ${target.filter((t) => t.jenisTransportasi === "KERETA").length}, BUS ${target.filter((t) => t.jenisTransportasi === "BUS").length})`);

  // Kereta: jaringan rel sekali
  let jaringan: JaringanRel | null = null;
  let alasanRel: string | null = null;
  let graf: GrafRel | null = null;
  if (target.some((t) => t.jenisTransportasi === "KERETA")) {
    const r = await ambilJaringanRel();
    jaringan = r.jaringan;
    alasanRel = r.alasan;
    if (jaringan) {
      graf = bangunGrafRel(jaringan.elemen);
      const komponen = new Set(graf.komponen).size;
      console.log(`Graf rel: ${graf.id.length} node, ${komponen} komponen`);
    }
  }

  const osrm = new KlienOsrm();
  const segmen: SegmenGeometri[] = [];
  for (const [i, t] of target.entries()) {
    const garisLurusKm = jarakGarisLurusKm(t.dari, t.ke);
    const dasar = { jenisTransportasi: t.jenisTransportasi, dari: { jenis: t.dari.jenis, nama: t.dari.nama, kota: t.dari.kota }, ke: { jenis: t.ke.jenis, nama: t.ke.nama, kota: t.ke.kota }, garisLurusKm };
    const metode =
      t.jenisTransportasi === "KERETA"
        ? `Jalur terpendek pada graf railway=rail OpenStreetMap (Overpass API), stasiun di-snap ke node rel terdekat ≤ ${RADIUS_SNAP_KM} km; disederhanakan ±${TOLERANSI_M} m`
        : `OSRM profil driving (server demo router.project-osrm.org, data OpenStreetMap); disederhanakan ±${TOLERANSI_M} m`;
    const gagal = (catatan: string): SegmenGeometri => ({ ...dasar, polyline: null, panjangKm: null, metode, sumber: null, catatan });

    if (t.dari.lat == null || t.dari.lng == null || t.ke.lat == null || t.ke.lng == null) {
      const tanpa = [t.dari, t.ke].filter((x) => x.lat == null).map((x) => x.nama).join(", ");
      segmen.push(gagal(`Gagal: koordinat ${tanpa} belum ada, layanan routing tidak dipanggil`));
      continue;
    }
    const a: LatLng = [t.dari.lat, t.dari.lng];
    const b: LatLng = [t.ke.lat, t.ke.lng];

    let hasil: { titik: LatLng[]; panjangKm: number } | { gagal: string };
    let sumber: string;
    if (t.jenisTransportasi === "KERETA") {
      if (!graf || !jaringan) {
        segmen.push(gagal(`Gagal: ${alasanRel ?? "jaringan rel tidak tersedia"}`));
        continue;
      }
      hasil = jalurRel(graf, a, b);
      sumber = jaringan.endpoint;
    } else {
      const r = await osrm.rute(a, b);
      hasil = r;
      sumber = "url" in r ? r.url : "";
      if ((i + 1) % 20 === 0) console.log(`  … ${i + 1}/${target.length} segmen (OSRM: ${osrm.jumlahPermintaan} permintaan, ${osrm.jumlahCache} dari cache)`);
    }
    if ("gagal" in hasil) {
      segmen.push(gagal(`Gagal: ${hasil.gagal}`));
      continue;
    }
    const panjangKm = satuDesimal(hasil.panjangKm);
    const rasio = garisLurusKm ? hasil.panjangKm / garisLurusKm : null;
    segmen.push({
      ...dasar,
      polyline: encodePolyline(sederhanakan(hasil.titik, TOLERANSI_M)),
      panjangKm,
      metode,
      sumber,
      catatan: rasio != null && rasio > AMBANG_CURIGA ? `Dicurigai: panjang jalur ${rasio.toFixed(1).replace(".", ",")}× jarak garis lurus (belum diperiksa manual)` : null,
    });
  }

  const hasilFile: GeometriRute = {
    keterangan:
      "Geometri jalur antar titik berurutan (KEPUTUSAN #11, SPEC §4.9), dibuat oleh backend/scripts/geometri-rute.ts. " +
      "Satu entri per pasangan titik tanpa memandang arah; arah kebalikan memakai polyline yang dibalik. " +
      "polyline = encoded polyline Google presisi 5, disederhanakan ±20 m; panjangKm dihitung sebelum disederhanakan. " +
      `Kereta: Overpass API (${jaringan?.endpoint ?? "tidak tersedia"}), kueri ${KUERI_OVERPASS}, data OSM per ${jaringan?.timestampOsm ?? "?"}. ` +
      "Bus: OSRM server demo (router.project-osrm.org), profil driving. " +
      "Data © OpenStreetMap contributors, lisensi ODbL (https://www.openstreetmap.org/copyright). Hasil routing, bukan jalur resmi operator.",
    dibuat: tanggalWIB(new Date()),
    segmen,
  };
  writeFileSync(FILE_HASIL, JSON.stringify(hasilFile, null, 2) + "\n");
  console.log(`\nTertulis: ${FILE_HASIL}`);

  // Laporan
  console.log("\n== Laporan geometri rute ==");
  for (const jenis of ["KERETA", "BUS"] as const) {
    const s = segmen.filter((x) => x.jenisTransportasi === jenis);
    const ok = s.filter((x) => x.polyline != null).length;
    console.log(`${jenis}: ${ok} berhasil, ${s.length - ok} gagal (dari ${s.length})`);
  }
  console.log(`OSRM: ${osrm.jumlahPermintaan} permintaan baru, ${osrm.jumlahCache} dari cache${osrm.mati ? " (DIHENTIKAN: tidak bisa diakses)" : ""}`);
  if (jaringan) console.log(`Overpass: ${jaringan.dariCache ? "dari cache" : "diunduh"} (${jaringan.endpoint}, data OSM ${jaringan.timestampOsm ?? "?"})`);
  else if (alasanRel) console.log(`Overpass: ${alasanRel}`);

  const gagalSemua = segmen.filter((x) => x.polyline == null);
  console.log(`\nSegmen gagal (${gagalSemua.length}):`);
  for (const x of gagalSemua) console.log(`  [${x.jenisTransportasi}] ${label(x)}: ${x.catatan}`);

  const curiga = segmen
    .filter((x) => x.panjangKm != null && x.garisLurusKm != null && x.panjangKm > AMBANG_CURIGA * x.garisLurusKm)
    .sort((p, q) => q.panjangKm! / q.garisLurusKm! - p.panjangKm! / p.garisLurusKm!);
  console.log(`\nSegmen dicurigai, panjang jalur > ${AMBANG_CURIGA}× garis lurus (${curiga.length}):`);
  for (const x of curiga) console.log(`  [${x.jenisTransportasi}] ${label(x)}: jalur ${x.panjangKm} km vs garis lurus ${x.garisLurusKm} km (${(x.panjangKm! / x.garisLurusKm!).toFixed(1)}×)`);
}

main().catch((e) => {
  // Cache rusak: cukup pesannya (berisi langkah perbaikan), tanpa stack trace.
  console.error(e instanceof Error && e.message.startsWith("Cache rusak:") ? e.message : e);
  process.exitCode = 1;
});
