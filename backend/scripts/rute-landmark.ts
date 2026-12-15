/**
 * Rute jalan landmark lokal → titik turun rekomendasi (KEPUTUSAN #12, SPEC §6): hitung SEKALI saat development,
 * tulis ke data/rute-landmark.json.
 *
 *   cd backend && npx tsx scripts/rute-landmark.ts
 *
 * - Pasangan = setiap landmark × titik rekomendasinya, dipilih dengan `pilihRekomendasi` atas data riset
 *   (fungsi yang sama dengan seed; semua layanan dianggap aktif).
 * - OSRM demo (profil driving), dari titik ke landmark, ≤ 1 permintaan/detik, User-Agent jelas,
 *   cache di backend/.cache/geometri/osrm/ (klien yang sama dengan scripts/geometri-rute.ts).
 * - Pasangan dengan garis lurus ≤ 1,5 km juga dihitung rute JALAN KAKI (KEPUTUSAN #14): OSRM FOSSGIS profil foot
 *   (routing.openstreetmap.de/routed-foot), ≤ 1 permintaan/detik, User-Agent jelas, cache di backend/.cache/geometri/osrm-foot/.
 *   Hasilnya di field `jalanKaki`; gagal → polyline null + alasan, dan seed memakai rute berkendara.
 * - Polyline disederhanakan ±20 m. Gagal → polyline null + alasan di catatan.
 * Aplikasi dan seed tidak menjalankan script ini.
 */
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BATAS_RUTE_JALAN_KAKI_KM, pilihRekomendasi } from "../src/domain/rekomendasiTurun.js";
import { jarakGarisLurusKm } from "../src/lib/haversine.js";
import { encodePolyline, sederhanakan } from "../src/lib/polyline.js";
import { tanggalWIB } from "../src/lib/waktu.js";
import { kandidatRekomendasiDariData } from "../src/seed/kandidatData.js";
import { bacaDataRiset, type RuteJalanKakiRiset, type RuteLandmark, type RuteLandmarkRiset } from "../src/seed/sumber.js";
import { KlienOsrm, OSRM_JALAN_KAKI_DASAR } from "./geometri/layananLuar.js";

const DIR_DATA = resolve(dirname(fileURLToPath(import.meta.url)), "../../data");
const FILE_HASIL = resolve(DIR_DATA, "rute-landmark.json");
const TOLERANSI_M = 20;
const AMBANG_CURIGA = 2;
const satuDesimal = (n: number) => Math.round(n * 10) / 10;

async function main() {
  const data = bacaDataRiset(DIR_DATA);
  const kandidat = [...kandidatRekomendasiDariData(data.kereta, data.bus, data.koordinat).values()];
  const pasangan = data.landmark.flatMap((l) => pilihRekomendasi(l, kandidat).map((r) => ({ landmark: l, titik: r.titik })));
  console.log(`Landmark: ${data.landmark.length}, pasangan landmark–titik: ${pasangan.length}`);

  const osrm = new KlienOsrm();
  const osrmKaki = new KlienOsrm({ dasar: OSRM_JALAN_KAKI_DASAR, subCache: "osrm-foot" });
  const rute: RuteLandmarkRiset[] = [];
  for (const [i, p] of pasangan.entries()) {
    const titik = { jenis: p.titik.jenis, nama: p.titik.nama, kota: p.titik.kota };
    const garisLurusKm = jarakGarisLurusKm(p.titik, p.landmark);
    const dari: [number, number] = [p.titik.lat!, p.titik.lng!];
    const ke: [number, number] = [p.landmark.lat!, p.landmark.lng!];
    const hasil = await osrm.rute(dari, ke);
    let jalanKaki: RuteJalanKakiRiset | null = null;
    if (garisLurusKm !== null && garisLurusKm <= BATAS_RUTE_JALAN_KAKI_KM) {
      const kaki = await osrmKaki.rute(dari, ke);
      jalanKaki =
        "gagal" in kaki
          ? { polyline: null, jarakKm: null, durasiMenit: null, sumber: null, catatan: kaki.gagal }
          : {
              polyline: encodePolyline(sederhanakan(kaki.titik, TOLERANSI_M)),
              jarakKm: satuDesimal(kaki.panjangKm),
              durasiMenit: kaki.durasiDetik === null ? null : Math.round(kaki.durasiDetik / 60),
              sumber: kaki.url,
              catatan: null,
            };
    }
    if ("gagal" in hasil) {
      rute.push({ landmark: p.landmark.nama, titik, polyline: null, jarakJalanKm: null, durasiMenit: null, garisLurusKm, sumber: null, catatan: hasil.gagal, jalanKaki });
    } else {
      rute.push({
        landmark: p.landmark.nama,
        titik,
        polyline: encodePolyline(sederhanakan(hasil.titik, TOLERANSI_M)),
        jarakJalanKm: satuDesimal(hasil.panjangKm),
        durasiMenit: hasil.durasiDetik === null ? null : Math.round(hasil.durasiDetik / 60),
        garisLurusKm,
        sumber: hasil.url,
        catatan: null,
        jalanKaki,
      });
    }
    if ((i + 1) % 25 === 0) console.log(`  ${i + 1}/${pasangan.length} (permintaan OSRM ${osrm.jumlahPermintaan}, dari cache ${osrm.jumlahCache})`);
  }

  const isi: RuteLandmark = {
    keterangan:
      "Rute jalan dari titik turun rekomendasi ke landmark (KEPUTUSAN #12, SPEC §6), dibuat oleh backend/scripts/rute-landmark.ts. " +
      "OSRM profil driving (server demo router.project-osrm.org, data © OpenStreetMap contributors, ODbL). " +
      `polyline = encoded polyline Google presisi 5 dari titik ke landmark, disederhanakan ±${TOLERANSI_M} m; jarakJalanKm dan durasiMenit dari jawaban OSRM ` +
      "(durasi mobil tanpa macet, perkiraan). garisLurusKm = haversine. Pemilihan titik mengikuti SPEC §6 (garis lurus ≤ 25 km, 3 stasiun + 3 terminal/agen/pool). " +
      `jalanKaki (KEPUTUSAN #14) = rute jalan kaki untuk pasangan dengan garisLurusKm ≤ ${BATAS_RUTE_JALAN_KAKI_KM} km dari OSRM FOSSGIS profil foot ` +
      "(routing.openstreetmap.de/routed-foot, data © OpenStreetMap contributors, ODbL); jarakKm dan durasiMenit dari jawabannya (perkiraan); " +
      "null untuk pasangan yang lebih jauh. Seed memakai jalanKaki kalau berhasil, kalau tidak rute berkendara.",
    dibuat: tanggalWIB(new Date()),
    rute,
  };
  writeFileSync(FILE_HASIL, `${JSON.stringify(isi, null, 2)}\n`);

  const berhasil = rute.filter((r) => r.polyline !== null);
  const gagal = rute.filter((r) => r.polyline === null);
  const curiga = berhasil.filter((r) => r.garisLurusKm !== null && r.jarakJalanKm! > AMBANG_CURIGA * r.garisLurusKm);
  console.log(`\nDitulis: ${FILE_HASIL}`);
  console.log(`OSRM: ${osrm.jumlahPermintaan} permintaan, ${osrm.jumlahCache} dari cache`);
  const kaki = rute.filter((r) => r.jalanKaki);
  console.log(`OSRM jalan kaki (FOSSGIS): ${osrmKaki.jumlahPermintaan} permintaan, ${osrmKaki.jumlahCache} dari cache`);
  console.log(`Jalan kaki (≤ ${BATAS_RUTE_JALAN_KAKI_KM} km): berhasil ${kaki.filter((r) => r.jalanKaki!.polyline !== null).length}/${kaki.length}`);
  for (const r of kaki.filter((x) => x.jalanKaki!.polyline === null)) console.log(`  GAGAL jalan kaki ${r.landmark} ← ${r.titik.nama}: ${r.jalanKaki!.catatan}`);
  const kakiCuriga = kaki.filter((r) => r.jalanKaki!.jarakKm !== null && r.garisLurusKm !== null && r.jalanKaki!.jarakKm > AMBANG_CURIGA * r.garisLurusKm);
  console.log(`Jalan kaki dicurigai (> ${AMBANG_CURIGA}× garis lurus, tetap disimpan): ${kakiCuriga.length}`);
  for (const r of kakiCuriga) console.log(`  ${r.landmark} ← ${r.titik.nama}: ${r.jalanKaki!.jarakKm} km jalan kaki vs ${r.garisLurusKm} km lurus (${(r.jalanKaki!.jarakKm! / r.garisLurusKm!).toFixed(1)}×)`);
  console.log(`Berhasil ${berhasil.length}/${rute.length}, gagal ${gagal.length}`);
  for (const r of gagal) console.log(`  GAGAL ${r.landmark} ← ${r.titik.nama}: ${r.catatan}`);
  console.log(`Dicurigai (jarak jalan > ${AMBANG_CURIGA}× garis lurus, tetap disimpan): ${curiga.length}`);
  for (const r of curiga) console.log(`  ${r.landmark} ← ${r.titik.nama}: ${r.jarakJalanKm} km jalan vs ${r.garisLurusKm} km lurus (${(r.jarakJalanKm! / r.garisLurusKm!).toFixed(1)}×)`);
}

main().catch((e) => {
  // Cache rusak: cukup pesannya (berisi langkah perbaikan), tanpa stack trace.
  console.error(e instanceof Error && e.message.startsWith("Cache rusak:") ? e.message : e);
  process.exitCode = 1;
});
