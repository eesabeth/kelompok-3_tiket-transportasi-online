/**
 * Pemesanan demo di semua status, dengan LogStatus yang konsisten (SPEC §4.7).
 * Harga, waktu naik/turun, dan batas bayar dihitung dengan fungsi domain yang sama seperti API.
 */
import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { konfigurasi } from "../config/env.js";
import type { Db } from "../db.js";
import type { StatusPemesanan } from "../generated/prisma/enums.js";
import { hitungHargaPerOrang } from "../domain/harga.js";
import { hitungBatasBayar, perkiraanWaktuTitik } from "../domain/perkiraan.js";
import { tambahHari, tambahMenit, tanggalWIB } from "../lib/waktu.js";
import { STATUS_MEMAKAI_KURSI, type PemakaianKursi } from "../domain/kursi.js";
import { pilihAcak, stringAcak } from "./acak.js";
import { pilihKursiDemo } from "./kursiDemo.js";

const FILE_CONTOH_BUKTI = resolve(dirname(fileURLToPath(import.meta.url)), "../../prisma/aset/contoh-bukti.png");
const ALASAN_TOLAK = "Nominal transfer pada bukti tidak sesuai dengan total pembayaran.";

const NAMA_DEPAN = {
  LAKI_LAKI: ["Ahmad", "Budi", "Rizky", "Fajar", "Dimas", "Agus", "Hendra", "Yoga"],
  PEREMPUAN: ["Siti", "Putri", "Ayu", "Nur", "Intan", "Wulan", "Lestari", "Maya"],
};
const NAMA_BELAKANG = ["Santoso", "Wibowo", "Rahmawati", "Hidayat", "Kusuma", "Permata", "Saputra", "Nugroho", "Wijaya", "Utami", "Pratama", "Anggraini"];

type Rencana = {
  user: "sabil" | "rani" | "bayu" | "dewi";
  status: StatusPemesanan;
  /** Nama layanan + titik pertama arahnya (nama layanan bus bisa sama untuk dua trayek). */
  layanan: string;
  awal: string;
  hari: number;
  asal?: string;
  tujuan?: string;
  jumlah: number;
  /** Untuk DIBATALKAN: dibatalkan dari status mana. */
  batalDari?: "MENUNGGU_PEMBAYARAN" | "DIKONFIRMASI";
};

const ARJUNO_BESOK: Rencana[] = [
  ...(["sabil", "rani", "bayu", "dewi", "rani", "bayu", "dewi", "sabil", "rani", "bayu"] as const).map(
    (user): Rencana => ({ user, status: "DIKONFIRMASI", layanan: "Arjuno", awal: "Surabaya Gubeng", hari: 1, jumlah: 4 }),
  ),
  { user: "dewi", status: "DIKONFIRMASI", layanan: "Arjuno", awal: "Surabaya Gubeng", hari: 1, tujuan: "Lawang", jumlah: 2 },
];

/**
 * Bus hampir penuh untuk demo denah (SPEC §4.7, KEPUTUSAN #13): Sugeng Rahayu Ekonomi AC Purabaya → Giwangan besok,
 * 7 × 4 penumpang di seluruh rute = 28 dari 30 kursi. Tidak memakai MENUNGGU_PEMBAYARAN supaya sisa kursi tidak
 * berubah sendiri di tengah demo (job KEDALUWARSA).
 */
const BUS_HAMPIR_PENUH: Rencana[] = (["rani", "bayu", "dewi", "rani", "bayu", "dewi", "rani"] as const).map(
  (user, i): Rencana => ({
    user,
    status: i === 6 ? "MENUNGGU_VERIFIKASI" : "DIKONFIRMASI",
    layanan: "Sugeng Rahayu Ekonomi AC",
    awal: "Terminal Purabaya",
    hari: 1,
    jumlah: 4,
  }),
);

/**
 * 41 pemesanan: SELESAI 6, DIKONFIRMASI 21 (11 di Arjuno besok, 6 di bus hampir penuh), MENUNGGU_VERIFIKASI 5,
 * MENUNGGU_PEMBAYARAN 3, DITOLAK 2, DIBATALKAN 2, KEDALUWARSA 2.
 */
export const RENCANA_DEMO: Rencana[] = [
  { user: "sabil", status: "SELESAI", layanan: "Argo Semeru", awal: "Gambir", hari: -3, tujuan: "Yogyakarta", jumlah: 2 },
  { user: "rani", status: "SELESAI", layanan: "Sancaka", awal: "Yogyakarta", hari: -2, jumlah: 1 },
  { user: "bayu", status: "SELESAI", layanan: "Arjuno", awal: "Surabaya Gubeng", hari: -1, jumlah: 3 },
  { user: "dewi", status: "SELESAI", layanan: "Sugeng Rahayu Ekonomi AC", awal: "Terminal Purabaya", hari: -2, jumlah: 2 },
  { user: "sabil", status: "SELESAI", layanan: "Probowangi", awal: "Surabaya Gubeng", hari: -3, asal: "Sidoarjo", tujuan: "Jember", jumlah: 1 },
  { user: "rani", status: "SELESAI", layanan: "Tentrem Ekonomi AC", awal: "Terminal Purabaya", hari: -1, jumlah: 1 },
  ...ARJUNO_BESOK,
  ...BUS_HAMPIR_PENUH,
  { user: "sabil", status: "DIKONFIRMASI", layanan: "Taksaka", awal: "Gambir", hari: 2, jumlah: 2 },
  { user: "bayu", status: "DIKONFIRMASI", layanan: "Gunung Harta Sleeper", awal: "RedBus Lounge Medaeng", hari: 3, jumlah: 1 },
  { user: "dewi", status: "DIKONFIRMASI", layanan: "Malioboro", awal: "Purwokerto", hari: 4, asal: "Yogyakarta", jumlah: 2 },
  { user: "rani", status: "DIKONFIRMASI", layanan: "Budiman Bisnis AC", awal: "Mall Cimahi", hari: 5, asal: "Terminal Leuwipanjang", tujuan: "Purworejo", jumlah: 2 },
  { user: "sabil", status: "MENUNGGU_VERIFIKASI", layanan: "Sancaka", awal: "Yogyakarta", hari: 2, asal: "Solo Balapan", jumlah: 1 },
  { user: "rani", status: "MENUNGGU_VERIFIKASI", layanan: "Eka Patas", awal: "Garasi Eka Sidoarjo", hari: 3, asal: "Terminal Purabaya", jumlah: 2 },
  { user: "bayu", status: "MENUNGGU_VERIFIKASI", layanan: "Argo Semeru", awal: "Gambir", hari: 6, jumlah: 1 },
  { user: "dewi", status: "MENUNGGU_VERIFIKASI", layanan: "Handoyo Patas AC", awal: "Terminal Arjosari", hari: 4, jumlah: 2 },
  { user: "sabil", status: "MENUNGGU_PEMBAYARAN", layanan: "Arjuno", awal: "Surabaya Gubeng", hari: 3, jumlah: 2 },
  { user: "bayu", status: "MENUNGGU_PEMBAYARAN", layanan: "Mila Sejahtera Ekonomi AC", awal: "Terminal Giwangan", hari: 5, asal: "Solo", tujuan: "Jember", jumlah: 1 },
  { user: "dewi", status: "MENUNGGU_PEMBAYARAN", layanan: "Jayakarta", awal: "Pasarsenen", hari: 7, tujuan: "Lempuyangan", jumlah: 3 },
  { user: "sabil", status: "DITOLAK", layanan: "Gaya Baru Selatan", awal: "Pasarsenen", hari: 3, jumlah: 1 },
  { user: "rani", status: "DITOLAK", layanan: "Sugeng Rahayu Patas AC", awal: "Terminal Leuwipanjang", hari: 2, jumlah: 2 },
  { user: "sabil", status: "DIBATALKAN", layanan: "Taksaka", awal: "Gambir", hari: 4, jumlah: 2, batalDari: "DIKONFIRMASI" },
  { user: "bayu", status: "DIBATALKAN", layanan: "Tentrem Ekonomi AC", awal: "Terminal Purabaya", hari: 2, jumlah: 1, batalDari: "MENUNGGU_PEMBAYARAN" },
  { user: "sabil", status: "KEDALUWARSA", layanan: "Probowangi", awal: "Surabaya Gubeng", hari: 1, jumlah: 1 },
  { user: "dewi", status: "KEDALUWARSA", layanan: "Gunung Harta Sleeper", awal: "RedBus Lounge Medaeng", hari: 4, jumlah: 2 },
];

type Log = { dariStatus: StatusPemesanan | null; keStatus: StatusPemesanan; aksi: string; olehUserId: number | null; catatan?: string; createdAt: Date };

/** Kosongkan isi UPLOAD_DIR (hanya boleh di dalam folder kerja backend). */
function kosongkanUploadDir(uploadDir: string): string {
  const dir = resolve(uploadDir);
  const rel = relative(process.cwd(), dir);
  if (rel === "" || rel.startsWith("..") || rel.split(sep).includes("..")) {
    throw new Error(`UPLOAD_DIR harus berada di dalam ${process.cwd()} (dapat: ${dir})`);
  }
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) rmSync(join(dir, f), { recursive: true, force: true });
  return dir;
}

export async function buatPemesananDemo(
  db: Db,
  opsi: { hariIni: string; now: Date; acak: () => number; uploadDir: string },
): Promise<void> {
  const { hariIni, now, acak } = opsi;
  kosongkanUploadDir(opsi.uploadDir);

  const user = new Map((await db.user.findMany({ select: { id: true, email: true } })).map((u) => [u.email.split("@")[0]!, u.id]));
  const adminId = user.get("admin")!;
  const layanan = await db.layanan.findMany({
    select: {
      id: true,
      nama: true,
      jenis: true,
      kelasTersedia: true,
      rute: { select: { urutan: true, bisaNaik: true, bisaTurun: true, titik: { select: { id: true, nama: true } } }, orderBy: { urutan: "asc" } },
      perjalanan: { select: { id: true, kelas: true, waktuBerangkat: true, durasiMenit: true, hargaPenuh: true } },
    },
  });

  const nikDipakai = new Set<string>();
  const kodeDipakai = new Set<string>();
  const unik = (set: Set<string>, buat: () => string) => {
    for (;;) {
      const k = buat();
      if (!set.has(k)) {
        set.add(k);
        return k;
      }
    }
  };

  // Kursi demo per perjalanan (SPEC §4.7): hanya pemesanan berstatus pemakai kursi yang memegang kursi, sama seperti API,
  // jadi kursi pemesanan DITOLAK/DIBATALKAN/KEDALUWARSA boleh dipakai lagi; validasiKursiSeed memeriksa hasil akhirnya.
  const pemakaianPerPerjalanan = new Map<number, PemakaianKursi[]>();

  for (const [i, r] of RENCANA_DEMO.entries()) {
    const l = layanan.find((x) => x.nama === r.layanan && x.rute[0]?.titik.nama === r.awal);
    if (!l) throw new Error(`Demo #${i}: layanan "${r.layanan}" dari "${r.awal}" tidak ditemukan`);
    const tanggal = tambahHari(hariIni, r.hari);
    // Keberangkatan pertama hari itu pada kelas pertama di kelasTersedia.
    const p = l.perjalanan
      .filter((x) => tanggalWIB(x.waktuBerangkat) === tanggal)
      .sort((a, b) => l.kelasTersedia.indexOf(a.kelas) - l.kelasTersedia.indexOf(b.kelas) || a.waktuBerangkat.getTime() - b.waktuBerangkat.getTime())
      .at(0);
    if (!p) throw new Error(`Demo #${i}: perjalanan ${l.nama} tanggal ${tanggal} tidak ditemukan`);

    const jumlahTitik = l.rute.length;
    const asal = r.asal ? l.rute.find((x) => x.titik.nama === r.asal) : l.rute[0];
    const tujuan = r.tujuan ? l.rute.find((x) => x.titik.nama === r.tujuan) : l.rute.at(-1);
    if (!asal || !tujuan || asal.urutan >= tujuan.urutan || !asal.bisaNaik || !tujuan.bisaTurun) {
      throw new Error(`Demo #${i}: segmen ${r.asal ?? r.awal} → ${r.tujuan ?? "akhir"} tidak sah di ${l.nama}`);
    }
    const waktuNaik = perkiraanWaktuTitik({ waktuBerangkat: p.waktuBerangkat, durasiMenit: p.durasiMenit, urutan: asal.urutan, jumlahTitik });
    const waktuTurun = perkiraanWaktuTitik({ waktuBerangkat: p.waktuBerangkat, durasiMenit: p.durasiMenit, urutan: tujuan.urutan, jumlahTitik });
    const hargaPerOrang = hitungHargaPerOrang({ hargaPenuh: p.hargaPenuh, asalUrutan: asal.urutan, tujuanUrutan: tujuan.urutan, jumlahTitik });

    // Garis waktu per status. Pemesanan masa depan dibuat relatif terhadap `now`; SELESAI relatif terhadap waktu naik.
    const pemilikId = user.get(r.user)!;
    let createdAt: Date;
    if (r.status === "SELESAI") createdAt = tambahMenit(waktuNaik, -2 * 24 * 60);
    else if (r.status === "MENUNGGU_PEMBAYARAN") createdAt = now;
    else if (r.status === "MENUNGGU_VERIFIKASI") createdAt = tambahMenit(now, -(20 + 7 * i));
    else if (r.status === "DIBATALKAN" && r.batalDari === "MENUNGGU_PEMBAYARAN") createdAt = tambahMenit(now, -120);
    else if (r.status === "DIBATALKAN") createdAt = tambahMenit(now, -2 * 24 * 60);
    else createdAt = tambahMenit(now, -24 * 60 - 13 * i);
    const batasBayar = hitungBatasBayar(createdAt, waktuNaik, konfigurasi.batasBayarMenit);

    const log: Log[] = [{ dariStatus: null, keStatus: "MENUNGGU_PEMBAYARAN", aksi: "BUAT", olehUserId: pemilikId, createdAt }];
    const tambah = (dari: StatusPemesanan, ke: StatusPemesanan, aksi: string, oleh: number | null, pada: Date, catatan?: string) =>
      log.push({ dariStatus: dari, keStatus: ke, aksi, olehUserId: oleh, createdAt: pada, ...(catatan ? { catatan } : {}) });
    const pakaiBukti = ["SELESAI", "DIKONFIRMASI", "MENUNGGU_VERIFIKASI", "DITOLAK"].includes(r.status) || r.batalDari === "DIKONFIRMASI";
    const buktiPada = tambahMenit(createdAt, r.status === "MENUNGGU_VERIFIKASI" ? 10 : 15);
    if (pakaiBukti) tambah("MENUNGGU_PEMBAYARAN", "MENUNGGU_VERIFIKASI", "UNGGAH_BUKTI", pemilikId, buktiPada);
    const dikonfirmasi = r.status === "SELESAI" || r.status === "DIKONFIRMASI" || r.batalDari === "DIKONFIRMASI";
    if (dikonfirmasi) tambah("MENUNGGU_VERIFIKASI", "DIKONFIRMASI", "TERIMA", adminId, tambahMenit(createdAt, 120));
    if (r.status === "SELESAI") tambah("DIKONFIRMASI", "SELESAI", "SELESAI", null, tambahMenit(waktuTurun, 1));
    if (r.status === "DITOLAK") tambah("MENUNGGU_VERIFIKASI", "DITOLAK", "TOLAK", adminId, tambahMenit(createdAt, 180), ALASAN_TOLAK);
    if (r.status === "DIBATALKAN") tambah(r.batalDari!, "DIBATALKAN", "BATALKAN", pemilikId, tambahMenit(now, r.batalDari === "DIKONFIRMASI" ? -180 : -90));
    if (r.status === "KEDALUWARSA") tambah("MENUNGGU_PEMBAYARAN", "KEDALUWARSA", "KEDALUWARSA", null, tambahMenit(batasBayar, 1));

    // Pemeriksaan konsistensi: urutan waktu log, tidak ada log di masa depan, aturan waktu SPEC §1.1.
    for (let k = 1; k < log.length; k++) {
      if (log[k]!.createdAt <= log[k - 1]!.createdAt) throw new Error(`Demo #${i}: waktu LogStatus tidak menaik`);
    }
    if (log.at(-1)!.createdAt > now) throw new Error(`Demo #${i}: LogStatus di masa depan (${l.nama} ${tanggal})`);
    if (pakaiBukti && buktiPada > batasBayar) throw new Error(`Demo #${i}: bukti diunggah setelah batas bayar`);
    if (dikonfirmasi && log.find((x) => x.aksi === "TERIMA")!.createdAt >= waktuNaik) throw new Error(`Demo #${i}: TERIMA setelah waktu naik`);
    if (r.status !== "SELESAI" && waktuNaik <= now) throw new Error(`Demo #${i}: perjalanan ${l.nama} ${tanggal} sudah berangkat`);
    if (r.status === "KEDALUWARSA" && batasBayar >= now) throw new Error(`Demo #${i}: batas bayar belum lewat`);

    const kode = unik(kodeDipakai, () => `TKT-${stringAcak(acak, 6)}`);
    let buktiBayarPath: string | null = null;
    if (pakaiBukti) {
      buktiBayarPath = join(opsi.uploadDir, `bukti-${kode}.png`);
      copyFileSync(FILE_CONTOH_BUKTI, resolve(buktiBayarPath));
    }
    const beriKodeTiket = dikonfirmasi;
    const pemakaian = pemakaianPerPerjalanan.get(p.id) ?? [];
    pemakaianPerPerjalanan.set(p.id, pemakaian);
    const kursi = pilihKursiDemo({ jenis: l.jenis, pemakaian, asalUrutan: asal.urutan, tujuanUrutan: tujuan.urutan, jumlah: r.jumlah, acak });
    if (STATUS_MEMAKAI_KURSI.includes(r.status)) {
      pemakaian.push({ pemesananId: i, status: r.status, asalUrutan: asal.urutan, tujuanUrutan: tujuan.urutan, kursi });
    }
    const penumpang = Array.from({ length: r.jumlah }, (_, n) => {
      const sabil = n === 0 && r.user === "sabil";
      const jenisKelamin: "PEREMPUAN" | "LAKI_LAKI" = !sabil && (i + n) % 2 === 0 ? "PEREMPUAN" : "LAKI_LAKI";
      return {
        kodeKursi: kursi[n]!,
        jenisKelamin,
        nama: sabil ? "Sabil" : `${pilihAcak(acak, NAMA_DEPAN[jenisKelamin])} ${pilihAcak(acak, NAMA_BELAKANG)}`,
        nomorIdentitas: unik(nikDipakai, () => `35${stringAcak(acak, 14, "0123456789")}`),
        kodeTiket: beriKodeTiket ? unik(kodeDipakai, () => stringAcak(acak, 10)) : null,
      };
    });

    await db.pemesanan.create({
      data: {
        kode,
        userId: pemilikId,
        perjalananId: p.id,
        asalTitikId: asal.titik.id,
        tujuanTitikId: tujuan.titik.id,
        asalUrutan: asal.urutan,
        tujuanUrutan: tujuan.urutan,
        waktuNaik,
        waktuTurun,
        jumlahPenumpang: r.jumlah,
        hargaPerOrang,
        totalHarga: hargaPerOrang * r.jumlah,
        status: r.status,
        batasBayar,
        buktiBayarPath,
        buktiDiunggahPada: pakaiBukti ? buktiPada : null,
        alasanPenolakan: r.status === "DITOLAK" ? ALASAN_TOLAK : null,
        createdAt,
        updatedAt: log.at(-1)!.createdAt,
        penumpang: { create: penumpang },
        logStatus: { create: log },
      },
    });
  }
}
