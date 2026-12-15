/**
 * Seed database dev (SPEC §4). Jalankan lewat `npm run db:reset` (migrate deploy + generate + seed) atau `npm run db:seed`.
 * Seed mengosongkan 11 tabel aplikasinya sendiri (tanpa `prisma migrate reset`) dan menolak berjalan ke DATABASE_URL_TEST.
 */
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { prisma } from "../src/db.js";
import { tanggalWIB } from "../src/lib/waktu.js";
import { bacaDataRiset } from "../src/seed/sumber.js";
import { seedMaster } from "../src/seed/tulis.js";
import { seedLandmark } from "../src/seed/landmark.js";
import { konfigurasi } from "../src/config/env.js";
import { prngDariTanggal } from "../src/seed/acak.js";
import { buatPemesananDemo } from "../src/seed/demo.js";
import { kosongkanTabel, pastikanBukanDbTest } from "../src/seed/kosongkan.js";
import { validasiKursiSeed } from "../src/seed/validasi.js";

const DIR_DATA = resolve(dirname(fileURLToPath(import.meta.url)), "../../data");

async function main() {
  pastikanBukanDbTest(process.env);
  const hariIni = tanggalWIB(new Date());
  const data = bacaDataRiset(DIR_DATA);
  await kosongkanTabel(prisma);
  const peringatan: string[] = [];
  console.log(`Seed untuk tanggal ${hariIni} (WIB)`);
  await seedMaster(prisma, { hariIni, data, peringatan });
  const { tanpaRute } = await seedLandmark(prisma, data.landmark, data.ruteLandmark);
  // Rute jalan landmark → titik turun (KEPUTUSAN #12): pasangan tanpa rute digambar garis lurus.
  for (const r of tanpaRute) peringatan.push(`rute jalan landmark tidak ada, dipakai garis lurus: ${r}`);
  await buatPemesananDemo(prisma, { hariIni, now: new Date(), acak: prngDariTanggal(hariIni), uploadDir: konfigurasi.uploadDir });
  await validasiKursiSeed(prisma);
  for (const p of peringatan) console.warn(`PERINGATAN: ${p}`);
  console.log("Seed selesai");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
