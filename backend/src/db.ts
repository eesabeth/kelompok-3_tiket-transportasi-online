import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "./generated/prisma/client.js";
import { pilihDatabaseUrl } from "./config/env.js";

/** Prisma Client tunggal. Di Vitest otomatis memakai DATABASE_URL_TEST (lihat pilihDatabaseUrl). */
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: pilihDatabaseUrl(process.env) }),
});

/** Klien di dalam `$transaction` interaktif. */
export type Tx = Prisma.TransactionClient;
/** Klien biasa atau klien transaksi: dipakai fungsi yang boleh jalan di dalam/luar transaksi. */
export type Db = PrismaClient | Tx;
