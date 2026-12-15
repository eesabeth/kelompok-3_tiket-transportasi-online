/**
 * Saran titik turun (SPEC §5, §6; KEPUTUSAN #12, #14) untuk satu tempat yang sudah dipilih:
 * - landmark lokal → LandmarkTitik (dihitung seed, dengan rute jalan), disaring ulang saat request;
 * - koordinat (tempat dari Photon) → dihitung saat request dengan aturan pemilihan yang sama, garis lurus.
 */
import { prisma } from "../db.js";
import { RADIUS_REKOMENDASI_KM, RUTE_DILAYANI_TURUN, ambilKandidatRekomendasi, pilihRekomendasi, urutkanPeringkat } from "../domain/rekomendasiTurun.js";
import type { JenisTitik, ModaRute } from "../generated/prisma/enums.js";
import { errorTidakDitemukan } from "../lib/errors.js";
import { jarakGarisLurusKm } from "../lib/haversine.js";

export type TempatSaran = {
  id: number | null;
  nama: string;
  kategori: string | null;
  kota: string | null;
  wilayah: string | null;
  lat: number | null;
  lng: number | null;
};

export type TitikSaran = {
  titikId: number;
  nama: string;
  jenis: JenisTitik;
  kota: string;
  wilayah: string | null;
  lat: number | null;
  lng: number | null;
  peringkat: number;
  keterangan: string | null;
  jarakGarisLurusKm: number | null;
  /** rute jalan dari titik ke tempat (KEPUTUSAN #12); null untuk tempat dari Photon atau rute yang gagal dihitung */
  jarakJalanKm: number | null;
  durasiMenit: number | null;
  geometriJalan: string | null;
  /** moda rute di atas (KEPUTUSAN #14): JALAN_KAKI untuk pasangan dekat, BERKENDARA selain itu; null = tanpa rute */
  modaRute: ModaRute | null;
};

export type SaranTurun = { tempat: TempatSaran; titik: TitikSaran[]; pesan: string | null };

export const NAMA_TEMPAT_DEFAULT = "Tempat pilihan";

function pesanKosong(t: { nama: string; lat: number | null; lng: number | null }, arah: "naik" | "turun"): string {
  if (t.lat == null || t.lng == null) return `Koordinat ${t.nama} belum tersedia, jadi titik ${arah} belum bisa disarankan.`;
  if (arah === "naik") return `Belum ada stasiun atau terminal untuk naik dalam radius ${RADIUS_REKOMENDASI_KM} km dari ${t.nama}.`;
  return `Belum ada stasiun atau terminal yang dilayani dalam radius ${RADIUS_REKOMENDASI_KM} km dari ${t.nama}.`;
}

const hasil = (tempat: TempatSaran, titik: TitikSaran[], arah: "naik" | "turun" = "turun"): SaranTurun => ({
  tempat,
  titik,
  pesan: titik.length === 0 ? pesanKosong(tempat, arah) : null,
});

export async function saranTurunLandmark(id: number): Promise<SaranTurun> {
  const l = await prisma.landmark.findUnique({
    where: { id },
    // LandmarkTitik dihitung saat seed; titik yang sejak itu tidak lagi dilayani turun disaring di sini.
    include: {
      titik: {
        where: { titik: { ruteTitik: { some: RUTE_DILAYANI_TURUN } } },
        orderBy: { peringkat: "asc" },
        include: { titik: { select: { id: true, nama: true, jenis: true, kota: true, wilayah: true, lat: true, lng: true } } },
      },
    },
  });
  if (!l) throw errorTidakDitemukan("Tempat tidak ditemukan");
  const tempat: TempatSaran = { id: l.id, nama: l.nama, kategori: l.kategori, kota: l.kota, wilayah: l.wilayah, lat: l.lat, lng: l.lng };
  // Peringkat dirapatkan (1..n) setelah titik yang tidak lagi dilayani disaring.
  const titik = l.titik.map(
    (lt, i): TitikSaran => ({
      titikId: lt.titik.id,
      nama: lt.titik.nama,
      jenis: lt.titik.jenis,
      kota: lt.titik.kota,
      wilayah: lt.titik.wilayah,
      lat: lt.titik.lat,
      lng: lt.titik.lng,
      peringkat: i + 1,
      keterangan: lt.keterangan,
      jarakGarisLurusKm: jarakGarisLurusKm(l, lt.titik),
      jarakJalanKm: lt.jarakJalanKm,
      durasiMenit: lt.durasiMenit,
      geometriJalan: lt.geometriJalan,
      modaRute: lt.modaRute,
    }),
  );
  return hasil(tempat, titik);
}

export async function saranTurunLokasi(p: { lat: number; lng: number; nama?: string }): Promise<SaranTurun> {
  const tempat: TempatSaran = { id: null, nama: p.nama ?? NAMA_TEMPAT_DEFAULT, kategori: null, kota: null, wilayah: null, lat: p.lat, lng: p.lng };
  const kandidat = await ambilKandidatRekomendasi(prisma);
  const titik = pilihRekomendasi(tempat, kandidat).map(
    (r): TitikSaran => ({
      titikId: r.titik.id,
      nama: r.titik.nama,
      jenis: r.titik.jenis,
      kota: r.titik.kota,
      wilayah: r.titik.wilayah,
      lat: r.titik.lat,
      lng: r.titik.lng,
      peringkat: r.peringkat,
      keterangan: null,
      jarakGarisLurusKm: jarakGarisLurusKm(tempat, r.titik),
      jarakJalanKm: null,
      durasiMenit: null,
      geometriJalan: null,
      modaRute: null,
    }),
  );
  return hasil(tempat, titik);
}

/**
 * Saran titik NAIK dekat landmark (kolom Asal, SPEC §5): dipilih saat request dengan aturan §6 memakai syarat naik.
 * Rute jalan, keterangan, dan kunci urut diambil dari LandmarkTitik pasangan yang sama kalau ada
 * (rute titik → tempat dipakai sebagai perkiraan arah sebaliknya), selain itu garis lurus.
 */
export async function saranNaikLandmark(id: number): Promise<SaranTurun> {
  const l = await prisma.landmark.findUnique({
    where: { id },
    include: { titik: { select: { titikId: true, keterangan: true, jarakJalanKm: true, durasiMenit: true, geometriJalan: true, modaRute: true } } },
  });
  if (!l) throw errorTidakDitemukan("Tempat tidak ditemukan");
  const tempat: TempatSaran = { id: l.id, nama: l.nama, kategori: l.kategori, kota: l.kota, wilayah: l.wilayah, lat: l.lat, lng: l.lng };
  const tersimpan = new Map(l.titik.map((x) => [x.titikId, x]));
  const terpilih = pilihRekomendasi(l, await ambilKandidatRekomendasi(prisma, "naik")).map((r) => {
    const x = tersimpan.get(r.titik.id);
    return {
      titikId: r.titik.id,
      nama: r.titik.nama,
      jenis: r.titik.jenis,
      kota: r.titik.kota,
      wilayah: r.titik.wilayah,
      lat: r.titik.lat,
      lng: r.titik.lng,
      keterangan: x?.keterangan ?? null,
      // titik terpilih selalu berkoordinat; cadangan r.jarakKm hanya untuk tipe
      jarakGarisLurusKm: jarakGarisLurusKm(l, r.titik) ?? r.jarakKm,
      jarakJalanKm: x?.jarakJalanKm ?? null,
      durasiMenit: x?.durasiMenit ?? null,
      geometriJalan: x?.geometriJalan ?? null,
      modaRute: x?.modaRute ?? null,
    };
  });
  return hasil(tempat, urutkanPeringkat(terpilih), "naik");
}
