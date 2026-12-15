/**
 * Seed master data: titik, operator, layanan per arah + rute, perjalanan H−3..H+13, pengguna demo (SPEC §4).
 */
import bcrypt from "bcryptjs";
import type { Db } from "../db.js";
import type { Prisma } from "../generated/prisma/client.js";
import { wilayahDariKota } from "../lib/wilayah.js";
import { buatWaktuWIB, tambahHari } from "../lib/waktu.js";
import { geometriRute, petaGeometri } from "./geometri.js";
import { KAPASITAS_DENAH } from "../domain/denah.js";
import { rencanaKeberangkatan, type Keberangkatan } from "./jadwal.js";
import { koordinatPusatArea, kumpulkanTitik, kunciTitik, normalisasiBus, normalisasiKereta, type LayananSeed } from "./normalisasi.js";
import type { DataRiset } from "./sumber.js";

export const HARI_SEBELUM = 3;
export const HARI_SESUDAH = 13;

export const PENGGUNA_DEMO = [
  { nama: "Admin Lintas", email: "admin@demo.id", jenisKelamin: null, password: "admin123", role: "ADMIN" },
  { nama: "Sabil", email: "sabil@demo.id", jenisKelamin: "LAKI_LAKI", password: "penumpang123", role: "PENUMPANG" },
  { nama: "Rani Pratiwi", email: "rani@demo.id", jenisKelamin: "PEREMPUAN", password: "penumpang123", role: "PENUMPANG" },
  { nama: "Bayu Saputra", email: "bayu@demo.id", jenisKelamin: "LAKI_LAKI", password: "penumpang123", role: "PENUMPANG" },
  { nama: "Dewi Lestari", email: "dewi@demo.id", jenisKelamin: "PEREMPUAN", password: "penumpang123", role: "PENUMPANG" },
] as const;

/** Pasangan layanan (DATA, BALIK) beserta rencana keberangkatannya. */
export function siapkanLayanan(data: DataRiset, peringatan: string[]): { layanan: LayananSeed; keberangkatan: Keberangkatan[] }[] {
  const pasangan = [...data.kereta.map(normalisasiKereta), ...data.bus.map(normalisasiBus)];
  return pasangan.flatMap(([d, b]) => {
    const r = rencanaKeberangkatan(d, b, { jadwalContoh: data.jadwalContoh, durasiRelasi: data.durasiRelasi, peringatan });
    // SPEC §4.5: kelas dari semua entri jadwal-contoh satu KA menggantikan kelasTersedia (kedua arah).
    const entri = d.jenis === "KERETA" ? data.jadwalContoh.kereta.filter((e) => e.ka === d.kunci) : [];
    const kelasTersedia = entri.length > 0 ? [...new Set(entri.flatMap((e) => e.kelas.map((k) => k.nama)))] : d.kelasTersedia;
    const hasil = [
      { layanan: { ...d, kelasTersedia }, keberangkatan: r.data },
      { layanan: { ...b, kelasTersedia }, keberangkatan: r.balik },
    ];
    for (const h of hasil) {
      for (const k of h.keberangkatan.flatMap((x) => x.kelas)) {
        if (!kelasTersedia.includes(k.nama)) throw new Error(`Kelas "${k.nama}" tidak ada di kelasTersedia ${h.layanan.nama}`);
      }
    }
    return hasil;
  });
}

export async function seedMaster(db: Db, opsi: { hariIni: string; data: DataRiset; peringatan: string[] }): Promise<void> {
  const { data, hariIni, peringatan } = opsi;
  const semua = siapkanLayanan(data, peringatan);

  // Titik + wilayah + koordinat
  const koordinat = new Map(data.koordinat.map((k) => [kunciTitik(k), k]));
  const titik = kumpulkanTitik(semua.map((s) => s.layanan));
  await db.titik.createMany({
    data: titik.map((t) => {
      const k = koordinat.get(kunciTitik(t));
      if (!k) throw new Error(`Titik ${kunciTitik(t)} tidak ada di koordinat-titik.json`);
      return { nama: t.nama, kode: t.kode, jenis: t.jenis, kota: t.kota, wilayah: wilayahDariKota(t.kota), lat: k.lat, lng: k.lng, koordinatPusatArea: koordinatPusatArea(k.catatan) };
    }),
  });
  const idTitik = new Map((await db.titik.findMany({ select: { id: true, jenis: true, nama: true, kota: true } })).map((t) => [kunciTitik(t), t.id]));

  // Operator
  const operator = new Map<string, "KERETA" | "BUS">();
  for (const { layanan } of semua) operator.set(layanan.operator, layanan.jenis);
  await db.operator.createMany({ data: [...operator].map(([nama, jenis]) => ({ nama, jenis })) });
  const idOperator = new Map((await db.operator.findMany({ select: { id: true, nama: true } })).map((o) => [o.nama, o.id]));

  // Layanan per arah + RuteTitik (dengan geometri, SPEC §4.9), lalu perjalanan
  const peta = petaGeometri(data.geometri.segmen);
  const tanpaGeometri = new Set<string>();
  const tanggal = Array.from({ length: HARI_SEBELUM + HARI_SESUDAH + 1 }, (_, i) => tambahHari(hariIni, i - HARI_SEBELUM));
  const perjalanan: Prisma.PerjalananCreateManyInput[] = [];
  for (const { layanan: l, keberangkatan } of semua) {
    const { geometri, tanpaEntri } = geometriRute(l.rute.map((r) => r.titik), peta);
    for (const t of tanpaEntri) tanpaGeometri.add(t);
    const dibuat = await db.layanan.create({
      data: {
        operatorId: idOperator.get(l.operator)!,
        jenis: l.jenis,
        nama: l.nama,
        nomor: l.nomor,
        kelasTersedia: l.kelasTersedia,
        statusData: l.statusData,
        sumber: l.sumber,
        catatan: l.catatan,
        aktif: true,
        rute: {
          create: l.rute.map((r, i) => ({
            titikId: idTitik.get(kunciTitik(r.titik))!,
            urutan: i + 1,
            bisaNaik: r.bisaNaik,
            bisaTurun: r.bisaTurun,
            geometriKeBerikutnya: geometri[i],
          })),
        },
      },
      select: { id: true },
    });
    for (const tgl of tanggal) {
      for (const k of keberangkatan) {
        for (const kelas of k.kelas) {
          perjalanan.push({
            layananId: dibuat.id,
            kelas: kelas.nama,
            waktuBerangkat: buatWaktuWIB(tgl, k.jam),
            durasiMenit: k.durasiMenit,
            kapasitas: KAPASITAS_DENAH[l.jenis],
            hargaPenuh: kelas.harga,
            sumberJadwal: k.sumberJadwal,
          });
        }
      }
    }
  }
  await db.perjalanan.createMany({ data: perjalanan });
  for (const t of tanpaGeometri) peringatan.push(`Geometri: pasangan tanpa entri di geometri-rute.json: ${t}`);

  // Pengguna demo
  const pengguna = await Promise.all(
    PENGGUNA_DEMO.map(async (u) => ({ nama: u.nama, email: u.email, jenisKelamin: u.jenisKelamin, role: u.role, passwordHash: await bcrypt.hash(u.password, 10) })),
  );
  await db.user.createMany({ data: pengguna });
}
