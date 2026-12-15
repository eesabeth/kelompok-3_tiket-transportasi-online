/** Satu pintu ke backend: prefix `/api`, token Bearer dari localStorage, error seragam `{ message, code?, errors? }`. */

export const KUNCI_TOKEN = "lintas.token";
export const EVENT_KELUAR = "lintas:keluar";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly errors?: Record<string, string>;

  constructor(status: number, message: string, code?: string, errors?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export type OpsiFetch = { method?: string; body?: unknown | FormData; signal?: AbortSignal };

type BodyError = { message?: unknown; code?: unknown; errors?: unknown };

async function bacaJson(res: Response): Promise<unknown> {
  const teks = await res.text();
  if (!teks) return null;
  try {
    return JSON.parse(teks);
  } catch {
    return null;
  }
}

/** Kirim permintaan ke backend; respons non-2xx → ApiError (401 dengan token → keluar). */
async function minta(path: string, opsi: OpsiFetch): Promise<Response> {
  const token = localStorage.getItem(KUNCI_TOKEN);
  const headers = new Headers();
  let body: BodyInit | undefined;
  if (opsi.body instanceof FormData) {
    body = opsi.body;
  } else if (opsi.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(opsi.body);
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method: opsi.method ?? "GET", headers, body, signal: opsi.signal });
  } catch (e) {
    if (opsi.signal?.aborted) throw e;
    throw new ApiError(0, "Tidak bisa terhubung ke server. Periksa koneksi, lalu coba lagi.");
  }

  if (!res.ok) {
    const data = await bacaJson(res);
    if (res.status === 401 && token) {
      localStorage.removeItem(KUNCI_TOKEN);
      window.dispatchEvent(new Event(EVENT_KELUAR));
    }
    const b = (data ?? {}) as BodyError;
    throw new ApiError(
      res.status,
      typeof b.message === "string" ? b.message : `Permintaan gagal (${res.status}).`,
      typeof b.code === "string" ? b.code : undefined,
      b.errors && typeof b.errors === "object" ? (b.errors as Record<string, string>) : undefined,
    );
  }
  return res;
}

export async function apiFetch<T>(path: string, opsi: OpsiFetch = {}): Promise<T> {
  return (await bacaJson(await minta(path, opsi))) as T;
}

/** File ber-auth (bukti bayar): Fetch dengan Bearer → Blob; tampilkan lewat URL.createObjectURL (SPEC §5). */
export async function apiBlob(path: string, signal?: AbortSignal): Promise<Blob> {
  return (await minta(path, { signal })).blob();
}
