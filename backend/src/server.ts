import { createApp } from "./app.js";
import { konfigurasi } from "./config/env.js";
import { jalankanJobSistem } from "./jobs/sistem.js";

createApp().listen(konfigurasi.port, () => {
  console.log(`Lintas API berjalan di http://localhost:${konfigurasi.port}`);
});

// Job sistem (SPEC §3.6) hanya dijadwalkan di sini, bukan di app.ts, supaya hanya berjalan saat server benar-benar dinyalakan.
let jobBerjalan = false;
async function tickJob(): Promise<void> {
  if (jobBerjalan) return;
  jobBerjalan = true;
  try {
    const hasil = await jalankanJobSistem();
    if (hasil.kedaluwarsa || hasil.selesai) console.log(`Job sistem: ${hasil.kedaluwarsa} kedaluwarsa, ${hasil.selesai} selesai`);
  } catch (e) {
    // Error dicatat tanpa mematikan server; dicoba lagi pada tick berikutnya.
    console.error("Job sistem gagal:", e);
  } finally {
    jobBerjalan = false;
  }
}
void tickJob();
setInterval(() => void tickJob(), 60_000);
