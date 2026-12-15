/**
 * Kursi untuk pemesanan demo (SPEC §4.7): kursi bebas di segmen itu, berdampingan kalau bisa, deterministik (PRNG seed).
 */
import { daftarKodeKursi } from "../domain/denah.js";
import { kursiTerpakai, type PemakaianKursi } from "../domain/kursi.js";
import type { JenisTransportasi } from "../generated/prisma/enums.js";

/** "2-15C" → bagian "2", baris "2-15"; "7C" → bagian "", baris "7". */
function letak(kode: string): { bagian: string; baris: string } {
  const m = /^(?:(\d+)-)?(\d+)[A-Z]$/.exec(kode);
  if (!m) throw new Error(`Kode kursi tidak dikenal: ${kode}`);
  return { bagian: m[1] ?? "", baris: `${m[1] ?? ""}-${m[2]}` };
}

/**
 * Pilih `jumlah` kursi yang bebas untuk segmen [asalUrutan, tujuanUrutan), dengan urutan kesukaan:
 * 1. deret berurutan di satu baris, 2. deret berurutan di satu gerbong (bagian), 3. kursi bebas mana pun (acak, urut denah).
 * Di antara deret yang memenuhi, satu dipilih dengan `acak`, jadi pemesanan tersebar di denah tetapi hasilnya tetap.
 */
export function pilihKursiDemo(a: {
  jenis: JenisTransportasi;
  pemakaian: readonly PemakaianKursi[];
  asalUrutan: number;
  tujuanUrutan: number;
  jumlah: number;
  acak: () => number;
}): string[] {
  const urutan = daftarKodeKursi(a.jenis);
  const terpakai = kursiTerpakai(a.pemakaian, a.asalUrutan, a.tujuanUrutan);
  const bebas = urutan.map((k) => !terpakai.has(k));
  if (bebas.filter(Boolean).length < a.jumlah) {
    throw new Error(`Kursi demo tidak cukup: butuh ${a.jumlah}, bebas ${bebas.filter(Boolean).length}`);
  }

  const sebaris: number[] = [];
  const segerbong: number[] = [];
  for (let s = 0; s + a.jumlah <= urutan.length; s++) {
    const deret = urutan.slice(s, s + a.jumlah);
    if (!deret.every((_, j) => bebas[s + j])) continue;
    const l = deret.map(letak);
    if (l.every((x) => x.baris === l[0]!.baris)) sebaris.push(s);
    else if (l.every((x) => x.bagian === l[0]!.bagian)) segerbong.push(s);
  }
  const calon = sebaris.length > 0 ? sebaris : segerbong;
  if (calon.length > 0) {
    const s = calon[Math.floor(a.acak() * calon.length)]!;
    return urutan.slice(s, s + a.jumlah);
  }

  // Tidak ada deret berdampingan: ambil kursi bebas secara acak, kembalikan dalam urutan denah.
  const sisa = urutan.filter((_, i) => bebas[i]);
  const dipilih = new Set<string>();
  while (dipilih.size < a.jumlah) dipilih.add(sisa[Math.floor(a.acak() * sisa.length)]!);
  return urutan.filter((k) => dipilih.has(k));
}
