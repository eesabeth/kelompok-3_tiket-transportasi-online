export type KodeKonflik =
  | "STATUS_TIDAK_VALID"
  | "KURSI_TIDAK_CUKUP"
  | "KURSI_TIDAK_TERSEDIA"
  | "SUDAH_BERANGKAT"
  | "BATAS_BAYAR_LEWAT"
  | "NIK_GANDA"
  | "PERJALANAN_DIPAKAI"
  | "LAYANAN_DIPAKAI"
  | "LAYANAN_NONAKTIF"
  | "MASIH_DIPAKAI";

export class AppError extends Error {
  status: number;
  code?: KodeKonflik;
  errors?: Record<string, string>;
  /** kode kursi mentah yang bentrok (409 KURSI_TIDAK_TERSEDIA); pesan memakai label ramah */
  kursi?: string[];

  constructor(status: number, message: string, opsi: { code?: KodeKonflik; errors?: Record<string, string>; kursi?: string[] } = {}) {
    super(message);
    this.name = "AppError";
    this.status = status;
    if (opsi.code) this.code = opsi.code;
    if (opsi.errors) this.errors = opsi.errors;
    if (opsi.kursi) this.kursi = opsi.kursi;
  }
}

export function errorValidasi(errors: Record<string, string>, message = "Data tidak valid"): AppError {
  return new AppError(400, message, { errors });
}

export function errorKonflik(code: KodeKonflik, message: string, errors?: Record<string, string>, kursi?: string[]): AppError {
  return new AppError(409, message, { code, ...(errors ? { errors } : {}), ...(kursi ? { kursi } : {}) });
}

export function errorTidakDitemukan(message = "Data tidak ditemukan"): AppError {
  return new AppError(404, message);
}

export function errorTidakMasuk(message = "Silakan masuk terlebih dahulu"): AppError {
  return new AppError(401, message);
}

export function errorDilarang(message = "Anda tidak memiliki akses"): AppError {
  return new AppError(403, message);
}

/** Kode error Prisma (mis. P2002 unik, P2003 foreign key) dari error apa pun, kalau ada. */
export function kodeErrorPrisma(e: unknown): string | undefined {
  return typeof e === "object" && e !== null && "code" in e && typeof e.code === "string" ? e.code : undefined;
}
