import type { z } from "zod";
import { errorValidasi } from "./errors.js";

/** Parse `data` dengan `skema`; gagal → AppError 400 dengan pesan pertama per path (path digabung titik). */
export function validasi<S extends z.ZodType>(skema: S, data: unknown): z.infer<S> {
  const hasil = skema.safeParse(data);
  if (hasil.success) return hasil.data;
  const errors: Record<string, string> = {};
  for (const issue of hasil.error.issues) {
    const kunci = issue.path.map(String).join(".") || "_";
    if (!(kunci in errors)) errors[kunci] = issue.message;
  }
  throw errorValidasi(errors);
}
