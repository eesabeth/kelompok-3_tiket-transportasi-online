/** Skema zod yang dipakai banyak endpoint. */
import { z } from "zod";
import { JenisKelamin, JenisTransportasi } from "../generated/prisma/enums.js";
import { errorTidakDitemukan } from "./errors.js";

export const skemaJenisKelamin = z.enum(JenisKelamin, { error: "Pilih jenis kelamin penumpang" });
export const skemaJenisTransportasi = z.enum(JenisTransportasi, { error: "Jenis transportasi harus KERETA atau BUS" });

/** Parameter query kosong ("" dari form) dianggap tidak dikirim. */
export function opsionalKosong<S extends z.ZodType>(skema: S) {
  return z.preprocess((v) => (v === "" ? undefined : v), skema.optional());
}

/** Teks pencarian opsional: di-trim, string kosong dianggap tidak dikirim. */
export const skemaQOpsional = z
  .string({ error: "Teks pencarian harus berupa teks" })
  .trim()
  .max(100, { error: "Teks pencarian maksimal 100 karakter" })
  .optional()
  .transform((q) => (q ? q : undefined));

/** Bilangan bulat positif dari query/path string. */
export function skemaIdAngka(pesan = "ID tidak valid") {
  return z.coerce.number({ error: pesan }).int({ error: pesan }).positive({ error: pesan });
}

/** Parameter path `:id` → bilangan bulat positif; selain itu 404 (data dengan id itu memang tidak ada). */
export function idDariParam(nilai: string | undefined, pesan = "Data tidak ditemukan"): number {
  const id = Number(nilai);
  if (!nilai || !/^\d+$/.test(nilai) || !Number.isSafeInteger(id) || id <= 0) throw errorTidakDitemukan(pesan);
  return id;
}

/** Pagination list: page ≥ 1 (default 1), limit 1–50 (default 10). Nilai kosong = default. */
export const skemaHalaman = {
  page: opsionalKosong(z.coerce.number({ error: "page harus angka" }).int({ error: "page harus bilangan bulat" }).min(1, { error: "page minimal 1" })).transform(
    (p) => p ?? 1,
  ),
  limit: opsionalKosong(
    z.coerce.number({ error: "limit harus angka" }).int({ error: "limit harus bilangan bulat" }).min(1, { error: "limit minimal 1" }).max(50, { error: "limit maksimal 50" }),
  ).transform((l) => l ?? 10),
};

export function metaHalaman(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

/** `q` pencarian tempat tujuan (GET /landmark/cari, GET /lokasi/cari): 2–100 karakter setelah trim. */
export const skemaKueriTempat = z.object({
  q: z
    .string({ error: "Teks pencarian wajib diisi" })
    .trim()
    .min(2, { error: "Teks pencarian minimal 2 karakter" })
    .max(100, { error: "Teks pencarian maksimal 100 karakter" }),
});
