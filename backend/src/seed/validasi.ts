/**
 * Validasi akhir seed (SPEC §4.7). Seed gagal kalau salah satu dilanggar:
 * 1. setiap perjalanan sisa(1, jumlahTitik) ≥ 0 (dihitung dengan hitungSisaKursi);
 * 2. setiap penumpang punya kodeKursi yang ada di denah perjalanannya, dan kapasitas = kapasitas denah;
 * 3. tidak ada kursi ganda: kursi sama, perjalanan sama, kedua pemesanan berstatus pemakai kursi, segmen tumpang-tindih.
 */
import type { Db } from "../db.js";
import { KAPASITAS_DENAH, kursiAdaDiDenah } from "../domain/denah.js";
import { STATUS_MEMAKAI_KURSI, hitungSisaKursi, segmenTumpangTindih } from "../domain/kursi.js";

export async function validasiKursiSeed(db: Db): Promise<void> {
  const daftar = await db.perjalanan.findMany({
    select: {
      id: true,
      kapasitas: true,
      layanan: { select: { jenis: true, _count: { select: { rute: true } } } },
      pemesanan: { select: { id: true, status: true, asalUrutan: true, tujuanUrutan: true, penumpang: { select: { kodeKursi: true } } } },
    },
    orderBy: { id: "asc" },
  });
  const sisa = await hitungSisaKursi(
    db,
    daftar.map((p) => ({ perjalananId: p.id, asalUrutan: 1, tujuanUrutan: p.layanan._count.rute })),
  );

  const gagal: string[] = [];
  daftar.forEach((p, i) => {
    const jenis = p.layanan.jenis;
    if (sisa[i]! < 0) gagal.push(`#${p.id}: sisa kursi ${sisa[i]}`);
    if (p.kapasitas !== KAPASITAS_DENAH[jenis]) gagal.push(`#${p.id}: kapasitas ${p.kapasitas}, denah ${jenis} ${KAPASITAS_DENAH[jenis]}`);
    for (const m of p.pemesanan) {
      const kursi = m.penumpang.map((x) => x.kodeKursi);
      for (const k of kursi) if (!kursiAdaDiDenah(jenis, k)) gagal.push(`#${p.id}: kursi ${k} (pemesanan ${m.id}) tidak ada di denah ${jenis}`);
      const ganda = kursi.filter((k, j) => kursi.indexOf(k) !== j);
      if (ganda.length > 0) gagal.push(`#${p.id}: kursi ${ganda.join(", ")} ganda di pemesanan ${m.id}`);
    }
    const memakai = p.pemesanan.filter((m) => STATUS_MEMAKAI_KURSI.includes(m.status));
    for (let a = 0; a < memakai.length; a++) {
      for (let b = a + 1; b < memakai.length; b++) {
        const x = memakai[a]!;
        const y = memakai[b]!;
        if (!segmenTumpangTindih(x.asalUrutan, x.tujuanUrutan, y.asalUrutan, y.tujuanUrutan)) continue;
        const kursiY = new Set(y.penumpang.map((q) => q.kodeKursi));
        const sama = x.penumpang.map((q) => q.kodeKursi).filter((k) => kursiY.has(k));
        if (sama.length > 0) gagal.push(`#${p.id}: kursi ${sama.join(", ")} ganda di pemesanan ${x.id} dan ${y.id}`);
      }
    }
  });
  if (gagal.length > 0) throw new Error(`Validasi kursi seed gagal di perjalanan ${gagal.join("; ")}`);
}
