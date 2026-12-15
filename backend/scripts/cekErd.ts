/**
 * Pemeriksaan docs/ERD.md terhadap backend/prisma/schema.prisma (dipakai scripts/cek-data.ts):
 * setiap model dan kolom (bukan relasi) harus tercantum di diagram Mermaid dengan tipe dan tanda nullable yang sama,
 * tanpa model/kolom yang tidak ada di schema; setiap enum dan nilainya harus ada di tabel enum ("| `Nama` | A, B |").
 */

type Kolom = { nama: string; tipe: string; opsional: boolean; daftar: boolean };
type Model = { nama: string; kolom: Kolom[] };

const SKALAR: Record<string, string> = { Int: "int", String: "string", Float: "float", Boolean: "boolean", DateTime: "datetime", Json: "json", BigInt: "bigint", Decimal: "decimal" };

function bacaSchema(schema: string): { model: Model[]; enumNilai: Map<string, string[]> } {
  const tanpaKomentar = schema.replace(/\/\/.*$/gm, "");
  const model: Model[] = [];
  const enumNilai = new Map<string, string[]>();
  for (const m of tanpaKomentar.matchAll(/^enum\s+(\w+)\s*\{([^}]*)\}/gm)) {
    enumNilai.set(m[1]!, m[2]!.split("\n").map((b) => b.trim()).filter((b) => /^\w+$/.test(b)));
  }
  const blokModel = [...tanpaKomentar.matchAll(/^model\s+(\w+)\s*\{([^}]*)\}/gm)];
  const namaModel = new Set(blokModel.map((m) => m[1]!));
  for (const m of blokModel) {
    const kolom: Kolom[] = [];
    for (const baris of m[2]!.split("\n")) {
      const x = /^\s*(\w+)\s+(\w+)(\[\])?(\?)?/.exec(baris);
      if (!x || baris.trim().startsWith("@@")) continue;
      const [, nama, tipe, daftar, opsional] = x;
      if (namaModel.has(tipe!)) continue; // relasi, bukan kolom
      kolom.push({ nama: nama!, tipe: tipe!, opsional: opsional === "?", daftar: daftar === "[]" });
    }
    model.push({ nama: m[1]!, kolom });
  }
  return { model, enumNilai };
}

/** Tipe di ERD (Mermaid): skalar huruf kecil, daftar `<tipe>_array`, enum memakai nama enumnya. */
function tipeErd(k: Kolom): string {
  const dasar = SKALAR[k.tipe] ?? k.tipe;
  return k.daftar ? `${dasar}_array` : dasar;
}

type KolomErd = { tipe: string; keterangan: string };

function bacaErd(erd: string): { entitas: Map<string, Map<string, KolomErd>>; enumNilai: Map<string, string[]> } {
  const mermaid = /```mermaid\s*\n([\s\S]*?)```/.exec(erd)?.[1] ?? "";
  const entitas = new Map<string, Map<string, KolomErd>>();
  for (const m of mermaid.matchAll(/^\s*(\w+)\s*\{([^}]*)\}/gm)) {
    const kolom = new Map<string, KolomErd>();
    for (const baris of m[2]!.split("\n")) {
      const x = /^\s*(\w+)\s+(\w+)(.*)$/.exec(baris);
      if (x) kolom.set(x[2]!, { tipe: x[1]!, keterangan: x[3]! });
    }
    entitas.set(m[1]!, kolom);
  }
  const enumNilai = new Map<string, string[]>();
  for (const m of erd.matchAll(/^\|\s*`(\w+)`\s*\|\s*([^|]+)\|/gm)) {
    enumNilai.set(m[1]!, m[2]!.split(",").map((v) => v.trim()).filter(Boolean));
  }
  return { entitas, enumNilai };
}

export function periksaErd(schema: string, erd: string): string[] {
  const s = bacaSchema(schema);
  const e = bacaErd(erd);
  const masalah: string[] = [];
  for (const m of s.model) {
    const kolomErd = e.entitas.get(m.nama);
    if (!kolomErd) {
      masalah.push(`ERD: model ${m.nama} tidak tercantum di docs/ERD.md`);
      continue;
    }
    for (const k of m.kolom) {
      const x = kolomErd.get(k.nama);
      if (!x) {
        masalah.push(`ERD: kolom ${m.nama}.${k.nama} (${k.tipe}${k.daftar ? "[]" : ""}${k.opsional ? "?" : ""}) tidak tercantum di docs/ERD.md`);
        continue;
      }
      if (x.tipe !== tipeErd(k)) masalah.push(`ERD: kolom ${m.nama}.${k.nama} bertipe ${x.tipe} di docs/ERD.md, seharusnya ${tipeErd(k)}`);
      if (k.opsional && !/nullable/.test(x.keterangan)) masalah.push(`ERD: kolom ${m.nama}.${k.nama} nullable di schema.prisma, beri keterangan "nullable" di docs/ERD.md`);
      if (!k.opsional && /"[^"]*\bnullable\b/.test(x.keterangan) && !/nullable =/.test(x.keterangan)) {
        masalah.push(`ERD: kolom ${m.nama}.${k.nama} tidak nullable di schema.prisma, tetapi ditandai "nullable" di docs/ERD.md`);
      }
    }
    for (const nama of kolomErd.keys()) {
      if (!m.kolom.some((k) => k.nama === nama)) masalah.push(`ERD: kolom ${m.nama}.${nama} ada di docs/ERD.md tetapi tidak ada di schema.prisma`);
    }
  }
  for (const nama of e.entitas.keys()) {
    if (!s.model.some((m) => m.nama === nama)) masalah.push(`ERD: model ${nama} ada di docs/ERD.md tetapi tidak ada di schema.prisma`);
  }
  for (const [nama, nilai] of s.enumNilai) {
    const di = e.enumNilai.get(nama);
    if (!di) masalah.push(`ERD: enum ${nama} tidak tercantum di tabel enum docs/ERD.md`);
    else if (di.join(",") !== nilai.join(",")) masalah.push(`ERD: nilai enum ${nama} di docs/ERD.md (${di.join(", ")}) tidak sama dengan schema.prisma (${nilai.join(", ")})`);
  }
  for (const nama of e.enumNilai.keys()) {
    if (!s.enumNilai.has(nama)) masalah.push(`ERD: enum ${nama} ada di docs/ERD.md tetapi tidak ada di schema.prisma`);
  }
  return masalah;
}

/** Blok ```mermaid yang berisi erDiagram pertama di sebuah dokumen Markdown, atau null. */
function blokErDiagram(md: string): string | null {
  for (const m of md.matchAll(/```mermaid\n([\s\S]*?)```/g)) if (m[1]!.trimStart().startsWith("erDiagram")) return m[1]!.trim();
  return null;
}

/** README.md memuat salinan diagram ERD; harus sama persis dengan blok di docs/ERD.md. */
export function periksaErdReadme(readme: string, erd: string): string[] {
  const diReadme = blokErDiagram(readme);
  if (diReadme === null) return ["README.md: blok mermaid erDiagram tidak ditemukan"];
  return diReadme === blokErDiagram(erd) ? [] : ["README.md: diagram ERD berbeda dengan docs/ERD.md; salin ulang blok mermaid erDiagram dari docs/ERD.md"];
}
