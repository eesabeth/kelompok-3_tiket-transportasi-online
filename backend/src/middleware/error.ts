import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError } from "../lib/errors.js";

export const tidakDitemukan: RequestHandler = (_req, res) => {
  res.status(404).json({ message: "Endpoint tidak ditemukan" });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    const body: { message: string; code?: string; errors?: Record<string, string>; kursi?: string[] } = { message: err.message };
    if (err.code) body.code = err.code;
    if (err.errors) body.errors = err.errors;
    if (err.kursi) body.kursi = err.kursi;
    res.status(err.status).json(body);
    return;
  }
  // Error dari body-parser (express.json): JSON rusak, body terlalu besar, dll.
  if (err && typeof err === "object" && "type" in err && typeof err.status === "number" && err.status >= 400 && err.status < 500) {
    const message = err.type === "entity.parse.failed" ? "Format JSON tidak valid" : "Permintaan tidak valid";
    res.status(err.status).json({ message });
    return;
  }
  console.error(err);
  res.status(500).json({ message: "Terjadi kesalahan pada server" });
};
