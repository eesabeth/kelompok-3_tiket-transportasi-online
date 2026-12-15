/**
 * Landmark dan titik turun rekomendasi (SPEC §6). Rekomendasi dihitung dari koordinat, tidak dipilih manual.
 */
import type { Db } from "../db.js";
import { ambilKandidatRekomendasi, pilihRekomendasi, urutkanPeringkat } from "../domain/rekomendasiTurun.js";
import { wilayahDariKota } from "../lib/wilayah.js";
import { kunciTitik } from "./normalisasi.js";
import type { LandmarkRiset, RuteLandmarkRiset } from "./sumber.js";

/** Kunci pasangan landmark–titik di data/rute-landmark.json. */
export const kunciRuteLandmark = (landmark: string, titik: { jenis: string; nama: string; kota: string }) => `${landmark} → ${kunciTitik(titik)}`;

/**
 * Hitung ulang seluruh LandmarkTitik dari koordinat landmark dan titik di database (keterangan dikosongkan).
 * Rute (KEPUTUSAN #12, #14) diambil dari `rute` per pasangan: jalan kaki kalau ada dan berhasil, kalau tidak berkendara.
 * Peringkat: `urutkanPeringkat` (jarak jalan kaki ≤ 1 km lebih dulu, lalu jarak jalan, cadangan garis lurus).
 * Mengembalikan pasangan terpilih yang tidak punya rute jalan (tanpa entri, atau entri gagal), untuk peringatan seed.
 */
export async function hitungRekomendasiLandmark(db: Db, rute: readonly RuteLandmarkRiset[] = []): Promise<{ tanpaRute: string[] }> {
  const [landmark, kandidat] = await Promise.all([
    db.landmark.findMany({ select: { id: true, nama: true, lat: true, lng: true }, orderBy: { id: "asc" } }),
    ambilKandidatRekomendasi(db),
  ]);
  const ruteMenurutKunci = new Map(rute.map((r) => [kunciRuteLandmark(r.landmark, r.titik), r]));
  const tanpaRute: string[] = [];
  const baris = landmark.flatMap((l) => {
    const terpilih = pilihRekomendasi(l, kandidat).map((r) => {
      const kunci = kunciRuteLandmark(l.nama, r.titik);
      const data = ruteMenurutKunci.get(kunci);
      const kaki = data?.jalanKaki;
      // Rute jalan kaki (≤ 1,5 km, KEPUTUSAN #14) didahulukan; gagal → rute berkendara (KEPUTUSAN #12).
      const pakai =
        kaki?.polyline != null && kaki.jarakKm != null
          ? { modaRute: "JALAN_KAKI" as const, jarakJalanKm: kaki.jarakKm, geometriJalan: kaki.polyline, durasiMenit: kaki.durasiMenit, sumberRute: kaki.sumber }
          : data?.polyline != null && data.jarakJalanKm != null
            ? { modaRute: "BERKENDARA" as const, jarakJalanKm: data.jarakJalanKm, geometriJalan: data.polyline, durasiMenit: data.durasiMenit, sumberRute: data.sumber }
            : { modaRute: null, jarakJalanKm: null, geometriJalan: null, durasiMenit: null, sumberRute: null };
      return {
        kunci,
        alasan: data ? (data.catatan ?? "rute gagal") : "tidak ada di data/rute-landmark.json",
        nama: r.titik.nama,
        titikId: r.titik.id,
        jarakGarisLurusKm: r.jarakKm,
        ...pakai,
      };
    });
    return urutkanPeringkat(terpilih).map((r) => {
      if (r.jarakJalanKm === null) tanpaRute.push(`${r.kunci} (${r.alasan})`);
      return {
        landmarkId: l.id,
        titikId: r.titikId,
        peringkat: r.peringkat,
        keterangan: null,
        geometriJalan: r.geometriJalan,
        jarakJalanKm: r.jarakJalanKm,
        durasiMenit: r.durasiMenit,
        sumberRute: r.sumberRute,
        modaRute: r.modaRute,
      };
    });
  });
  await db.landmarkTitik.deleteMany({});
  await db.landmarkTitik.createMany({ data: baris });
  return { tanpaRute };
}

/** Buat Landmark dari data riset, hitung rekomendasinya (dengan rute jalan), lalu isi keterangan yang bersumber. */
export async function seedLandmark(db: Db, data: LandmarkRiset[], rute: readonly RuteLandmarkRiset[] = []): Promise<{ tanpaRute: string[] }> {
  const dibuat = await db.landmark.createManyAndReturn({
    data: data.map((l) => ({ nama: l.nama, alias: l.alias, kota: l.kota, wilayah: wilayahDariKota(l.kota), kategori: l.kategori, lat: l.lat, lng: l.lng })),
    select: { id: true, nama: true },
  });
  const idLandmark = new Map(dibuat.map((l) => [l.nama, l.id]));
  const hasil = await hitungRekomendasiLandmark(db, rute);

  const perluTitik = data.flatMap((l) => l.keterangan ?? []);
  if (perluTitik.length === 0) return hasil;
  const titik = await db.titik.findMany({
    where: { OR: perluTitik.map((k) => ({ nama: k.nama, kota: k.kota })) },
    select: { id: true, jenis: true, nama: true, kota: true },
  });
  const idTitik = new Map(titik.map((t) => [kunciTitik(t), t.id]));
  for (const l of data) {
    for (const k of l.keterangan ?? []) {
      const titikId = idTitik.get(kunciTitik(k));
      if (titikId === undefined) throw new Error(`Keterangan landmark "${l.nama}": titik ${kunciTitik(k)} tidak ada di database`);
      const { count } = await db.landmarkTitik.updateMany({
        where: { landmarkId: idLandmark.get(l.nama)!, titikId },
        data: { keterangan: k.teks },
      });
      if (count === 0) throw new Error(`Keterangan landmark "${l.nama}": titik ${kunciTitik(k)} tidak terpilih sebagai rekomendasi`);
    }
  }
  return hasil;
}
