/**
 * Pemanggilan layanan luar untuk script geometri rute (SPEC §4.9): OSRM demo (bus) dan Overpass API (jaringan rel).
 * Hanya dipakai script development; aplikasi tidak pernah memanggil layanan ini.
 *
 * Etika pemakaian:
 * - OSRM: permintaan berurutan, jeda ≥ 1 detik dari AWAL permintaan sebelumnya (termasuk percobaan ulang),
 *   User-Agent jelas, jawaban deterministik (Ok / NoRoute) di-cache per segmen.
 * - Overpass: satu kueri untuk seluruh Pulau Jawa, di-cache; tidak diunduh ulang kalau cache ada.
 * - Gagal setelah beberapa kali mencoba dengan jeda → berhenti memanggil layanan itu (segmen terdampak null).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { decodePolyline, type LatLng } from "../../src/lib/polyline.js";
import type { OverpassElemen } from "./grafRel.js";

export const USER_AGENT = "LintasGeometriRute/1.0 (skrip satu kali untuk proyek kuliah; tanpa pemakaian saat aplikasi berjalan)";
export const DIR_CACHE = resolve(dirname(fileURLToPath(import.meta.url)), "../../.cache/geometri");

export const OSRM_DASAR = "https://router.project-osrm.org/route/v1/driving";
/** OSRM FOSSGIS profil jalan kaki (KEPUTUSAN #14); jalur URL tetap "driving", profilnya ditentukan "routed-foot". Maks 1 permintaan/detik. */
export const OSRM_JALAN_KAKI_DASAR = "https://routing.openstreetmap.de/routed-foot/route/v1/driving";
const JEDA_MIN_OSRM_MS = 1100; // > 1 detik, supaya tidak pernah lebih cepat dari 1 permintaan/detik
const JEDA_ULANG_OSRM_MS = [5_000, 15_000];
const MAKS_GAGAL_BERUNTUN_OSRM = 5;

export const OVERPASS_UTAMA = "https://overpass-api.de/api/interpreter";
export const OVERPASS_CERMIN = "https://overpass.private.coffee/api/interpreter";
/** Bounding box Pulau Jawa (selatan, barat, utara, timur). Lampung (−5,4) dan Bali tidak punya rel di dalamnya. */
export const KUERI_OVERPASS = '[out:json][timeout:900];way["railway"="rail"](-8.9,105.0,-5.8,114.7);(._;>;);out skel qt;';
const JEDA_ULANG_OVERPASS_MS = [15_000, 60_000, 120_000];
const BATAS_WAKTU_OVERPASS_MS = 16 * 60_000;

const tidur = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

/** Cache yang tidak bisa dibaca: jangan menebak isinya, minta cache dibangun ulang. */
function bacaCache<T>(file: string, dirCache: string, baca: (teks: string) => T): T {
  try {
    return baca(readFileSync(file, "utf8"));
  } catch (e) {
    const alasan = e instanceof Error ? e.message : String(e);
    throw new Error(`Cache rusak: ${file} (${alasan}). Hapus folder ${dirCache} lalu jalankan ulang.`);
  }
}

/** Test tidak boleh memanggil layanan luar sungguhan: fetch wajib disuntik saat berjalan di Vitest. */
function fetchAman(fetchFn: typeof fetch | undefined): typeof fetch {
  if (fetchFn) return fetchFn;
  if (process.env.VITEST) throw new Error("Test harus menyuntikkan fetchFn: layanan luar tidak boleh dipanggil dari test");
  return fetch;
}

export type OpsiKlienOsrm = {
  /** URL dasar layanan route, tanpa koordinat (default: OSRM demo profil driving). */
  dasar?: string;
  /** Subfolder cache di bawah dirCache (default "osrm"). */
  subCache?: string;
  dirCache?: string;
  fetchFn?: typeof fetch;
  jedaMinMs?: number;
  jedaUlangMs?: number[];
};

type HasilJalur = { titik: LatLng[]; panjangKm: number; durasiDetik: number | null; url: string } | { gagal: string };
type JawabanOsrm = { code?: string; message?: string; routes?: { geometry: string; distance: number; duration?: number }[] };

/** Status pemanggilan OSRM selama satu kali jalan script. */
export class KlienOsrm {
  private terakhir = 0;
  private gagalBeruntun = 0;
  private readonly dasar: string;
  private readonly dirCache: string;
  private readonly subCache: string;
  private readonly fetchFn: typeof fetch;
  private readonly jedaMinMs: number;
  private readonly jedaUlangMs: number[];
  mati = false;
  jumlahPermintaan = 0;
  jumlahCache = 0;

  constructor(opsi: OpsiKlienOsrm = {}) {
    this.dasar = opsi.dasar ?? OSRM_DASAR;
    this.dirCache = opsi.dirCache ?? DIR_CACHE;
    this.subCache = opsi.subCache ?? "osrm";
    this.fetchFn = fetchAman(opsi.fetchFn);
    this.jedaMinMs = opsi.jedaMinMs ?? JEDA_MIN_OSRM_MS;
    this.jedaUlangMs = opsi.jedaUlangMs ?? JEDA_ULANG_OSRM_MS;
  }

  private async tungguGiliran() {
    const sisa = this.jedaMinMs - (Date.now() - this.terakhir);
    if (sisa > 0) await tidur(sisa);
    this.terakhir = Date.now();
  }

  async rute(a: LatLng, b: LatLng): Promise<HasilJalur> {
    const url = `${this.dasar}/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=polyline`;
    const fileCache = resolve(this.dirCache, this.subCache, `${createHash("sha1").update(url).digest("hex")}.json`);
    let jawaban: JawabanOsrm | null = null;

    if (existsSync(fileCache)) {
      jawaban = bacaCache(fileCache, this.dirCache, (t) => JSON.parse(t) as JawabanOsrm);
      this.jumlahCache++;
    } else {
      if (this.mati) return { gagal: `OSRM tidak bisa diakses (dihentikan setelah ${MAKS_GAGAL_BERUNTUN_OSRM} segmen berturut-turut gagal)` };
      let alasan = "";
      let percobaan = 0;
      for (; percobaan <= this.jedaUlangMs.length; percobaan++) {
        if (percobaan > 0) await tidur(this.jedaUlangMs[percobaan - 1]!);
        await this.tungguGiliran();
        this.jumlahPermintaan++;
        try {
          const res = await this.fetchFn(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(30_000) });
          const teks = await res.text();
          let json: JawabanOsrm | null = null;
          try {
            json = JSON.parse(teks) as JawabanOsrm | null;
          } catch {
            // Bukan JSON (halaman error proxy, dsb.): ditangani sebagai kegagalan HTTP di bawah.
          }
          if ((res.ok && json) || json?.code === "NoRoute" || json?.code === "NoSegment") {
            jawaban = json;
            break;
          }
          if (res.status === 400) {
            // Permintaan ditolak (InvalidQuery, InvalidValue, TooBig, ...): mengulang tidak membantu, dan ini bukan tanda OSRM mati.
            const kode = json?.code ? ` ${json.code}` : "";
            const pesan = json?.message ? `: ${json.message}` : "";
            return { gagal: `OSRM menolak permintaan (HTTP 400${kode}${pesan}); tidak dicoba ulang` };
          }
          alasan = `HTTP ${res.status}${json?.code ? ` ${json.code}` : ` ${teks.slice(0, 80).replace(/\s+/g, " ")}`}`.trimEnd();
        } catch (e) {
          alasan = e instanceof Error ? e.message : String(e);
        }
      }
      if (!jawaban) {
        this.gagalBeruntun++;
        if (this.gagalBeruntun >= MAKS_GAGAL_BERUNTUN_OSRM) this.mati = true;
        return { gagal: `OSRM gagal setelah ${percobaan} percobaan: ${alasan}` };
      }
      this.gagalBeruntun = 0;
      mkdirSync(dirname(fileCache), { recursive: true });
      writeFileSync(fileCache, JSON.stringify(jawaban));
    }

    const rute = jawaban?.code === "Ok" ? jawaban.routes?.[0] : undefined;
    if (!rute) return { gagal: `OSRM: ${jawaban?.code ?? "tanpa kode"}${jawaban?.message ? ` (${jawaban.message})` : ""}` };
    return { titik: decodePolyline(rute.geometry), panjangKm: rute.distance / 1000, durasiDetik: rute.duration ?? null, url };
  }
}

export type JaringanRel = { elemen: OverpassElemen[]; endpoint: string; timestampOsm: string | null; dariCache: boolean };

/** Jaringan `railway=rail` Pulau Jawa: dari cache kalau ada, kalau tidak diunduh sekali. null = Overpass tidak bisa diakses. */
export async function ambilJaringanRel(
  log: (s: string) => void = console.log,
  opsi: { dirCache?: string; fetchFn?: typeof fetch } = {},
): Promise<{ jaringan: JaringanRel | null; alasan: string | null }> {
  const dirCache = opsi.dirCache ?? DIR_CACHE;
  const fileCache = resolve(dirCache, "overpass-rel-jawa.json");
  const fileMeta = resolve(dirCache, "overpass-rel-jawa.meta.json");
  const baca = (teks: string) => {
    const json = JSON.parse(teks) as { elements?: OverpassElemen[]; remark?: string; osm3s?: { timestamp_osm_base?: string } };
    if (json.remark && /error/i.test(json.remark)) throw new Error(`Overpass: ${json.remark}`);
    if (!json.elements || json.elements.length === 0) throw new Error("Overpass: jawaban tanpa elemen");
    return { elemen: json.elements, timestampOsm: json.osm3s?.timestamp_osm_base ?? null };
  };

  if (existsSync(fileCache)) {
    const meta = existsSync(fileMeta) ? bacaCache(fileMeta, dirCache, (t) => JSON.parse(t) as { endpoint: string }) : { endpoint: OVERPASS_UTAMA };
    const isi = bacaCache(fileCache, dirCache, baca);
    log(`Overpass: memakai cache ${fileCache} (${isi.elemen.length} elemen, data OSM ${isi.timestampOsm ?? "?"})`);
    return { jaringan: { ...isi, endpoint: meta.endpoint, dariCache: true }, alasan: null };
  }

  const fetchFn = fetchAman(opsi.fetchFn);
  const percobaan = [OVERPASS_UTAMA, OVERPASS_UTAMA, OVERPASS_UTAMA, OVERPASS_CERMIN];
  let alasan = "";
  for (let i = 0; i < percobaan.length; i++) {
    if (i > 0) {
      log(`Overpass: menunggu ${JEDA_ULANG_OVERPASS_MS[i - 1]! / 1000} detik sebelum mencoba lagi (${alasan})`);
      await tidur(JEDA_ULANG_OVERPASS_MS[i - 1]!);
    }
    const endpoint = percobaan[i]!;
    log(`Overpass: mengunduh jaringan rel Pulau Jawa dari ${endpoint} (percobaan ${i + 1}/${percobaan.length})`);
    try {
      const res = await fetchFn(endpoint, {
        method: "POST",
        headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: KUERI_OVERPASS }).toString(),
        signal: AbortSignal.timeout(BATAS_WAKTU_OVERPASS_MS),
      });
      const teks = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${teks.slice(0, 120).replace(/\s+/g, " ")}`);
      const isi = baca(teks);
      mkdirSync(dirCache, { recursive: true });
      writeFileSync(fileCache, teks);
      writeFileSync(fileMeta, JSON.stringify({ endpoint, diunduh: new Date().toISOString(), kueri: KUERI_OVERPASS }));
      log(`Overpass: ${isi.elemen.length} elemen tersimpan di cache`);
      return { jaringan: { ...isi, endpoint, dariCache: false }, alasan: null };
    } catch (e) {
      alasan = e instanceof Error ? e.message : String(e);
    }
  }
  return { jaringan: null, alasan: `Overpass tidak bisa diakses setelah ${percobaan.length} percobaan: ${alasan}` };
}
