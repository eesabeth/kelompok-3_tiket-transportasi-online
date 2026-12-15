/** Daftar, masuk, dan token JWT (SPEC §5, Keputusan implementasi #2). */
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { konfigurasi } from "../config/env.js";
import { prisma } from "../db.js";
import type { User } from "../generated/prisma/client.js";
import { skemaJenisKelamin } from "../lib/skema.js";
import { Role, type JenisKelamin } from "../generated/prisma/enums.js";
import { errorTidakMasuk, errorValidasi, kodeErrorPrisma } from "../lib/errors.js";
import type { Pengguna } from "../types/express.js";

const MASA_BERLAKU = "7d";
const PESAN_EMAIL_DIPAKAI = "Email sudah terdaftar";

const skemaEmail = z.string().trim().toLowerCase().pipe(z.email({ error: "Format email tidak valid" }));

export const skemaProfil = z.object({ jenisKelamin: skemaJenisKelamin });

export const skemaDaftar = z.object({
  jenisKelamin: skemaJenisKelamin.optional(),
  nama: z.string({ error: "Nama wajib diisi" }).trim().min(2, { error: "Nama minimal 2 karakter" }).max(100, { error: "Nama maksimal 100 karakter" }),
  email: skemaEmail,
  password: z.string({ error: "Password wajib diisi" }).min(8, { error: "Password minimal 8 karakter" }),
  // Akun ADMIN hanya dibuat lewat seed: field role dengan nilai apa pun ditolak (SPEC §5).
  role: z.never({ error: "Peran tidak boleh dikirim saat pendaftaran" }).optional(),
});

export const skemaMasuk = z.object({
  email: skemaEmail,
  password: z.string({ error: "Password wajib diisi" }).min(1, { error: "Password wajib diisi" }),
});

export type ProfilPengguna = { id: number; nama: string; email: string; role: Role; jenisKelamin?: JenisKelamin };
export type HasilMasuk = { token: string; pengguna: ProfilPengguna };

function profil(u: Pick<User, "id" | "nama" | "email" | "role" | "jenisKelamin">): ProfilPengguna {
  return { id: u.id, nama: u.nama, email: u.email, role: u.role, jenisKelamin: u.jenisKelamin ?? undefined };
}

function rahasia(): string {
  if (!konfigurasi.jwtSecret) throw new Error("JWT_SECRET belum diisi (lihat .env.example)");
  return konfigurasi.jwtSecret;
}

export function buatToken(user: Pick<User, "id" | "role">): string {
  return jwt.sign({ sub: String(user.id), role: user.role }, rahasia(), { expiresIn: MASA_BERLAKU });
}

/**
 * Token sah DAN pengguna masih ada dengan role yang sama → Pengguna; selain itu 401.
 * Menutup token lama yang id-nya dipakai ulang (mis. setelah db:reset) atau yang role-nya sudah tidak berlaku.
 */
export async function verifikasiToken(token: string): Promise<Pengguna> {
  const dariToken = bacaToken(token);
  const user = await prisma.user.findUnique({ where: { id: dariToken.id }, select: { role: true, jenisKelamin: true } });
  if (!user || user.role !== dariToken.role) throw errorTidakMasuk("Sesi tidak valid atau sudah berakhir, silakan masuk lagi");
  return { ...dariToken, jenisKelamin: user.jenisKelamin };
}

/** Token → Pengguna (hanya tanda tangan dan isi, tanpa database); token tidak ada/rusak/kedaluwarsa → 401. */
export function bacaToken(token: string): Pengguna {
  try {
    const isi = jwt.verify(token, rahasia(), { algorithms: ["HS256"] });
    if (typeof isi === "string") throw new Error("payload string");
    const id = Number(isi.sub);
    const role = isi.role as unknown;
    if (!Number.isInteger(id) || id <= 0 || (role !== Role.ADMIN && role !== Role.PENUMPANG)) throw new Error("payload tidak valid");
    return { id, role };
  } catch {
    throw errorTidakMasuk("Sesi tidak valid atau sudah berakhir, silakan masuk lagi");
  }
}

export async function daftar(input: z.infer<typeof skemaDaftar>): Promise<HasilMasuk> {
  if (await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
    throw errorValidasi({ email: PESAN_EMAIL_DIPAKAI });
  }
  let user: User;
  try {
    user = await prisma.user.create({
      data: { nama: input.nama, jenisKelamin: input.jenisKelamin, email: input.email, passwordHash: await bcrypt.hash(input.password, 10), role: Role.PENUMPANG },
    });
  } catch (e) {
    // Dua pendaftaran bersamaan dengan email sama: constraint unik yang memutuskan.
    if (kodeErrorPrisma(e) === "P2002") throw errorValidasi({ email: PESAN_EMAIL_DIPAKAI });
    throw e;
  }
  return { token: buatToken(user), pengguna: profil(user) };
}

export async function masuk(input: z.infer<typeof skemaMasuk>): Promise<HasilMasuk> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw errorTidakMasuk("Email atau password salah");
  }
  return { token: buatToken(user), pengguna: profil(user) };
}

export async function ambilProfil(pengguna: Pengguna): Promise<ProfilPengguna> {
  const user = await prisma.user.findUnique({ where: { id: pengguna.id } });
  if (!user) throw errorTidakMasuk("Akun tidak ditemukan, silakan masuk lagi");
  return profil(user);
}

/** Hanya akun lama yang belum mengisi profil. Kondisi pada UPDATE juga mencegah dua perubahan bersamaan. */
export async function lengkapiProfil(pengguna: Pengguna, { jenisKelamin }: z.infer<typeof skemaProfil>) {
  await prisma.user.updateMany({
    where: { id: pengguna.id, role: "PENUMPANG", jenisKelamin: null },
    data: { jenisKelamin },
  });
  const hasil = await ambilProfil(pengguna);
  if (hasil.jenisKelamin !== jenisKelamin) throw errorValidasi({ jenisKelamin: "Jenis kelamin sudah tersimpan. Muat ulang halaman." });
  return hasil;
}
