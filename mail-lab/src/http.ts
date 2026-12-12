import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** One error shape for the page: { error: { message } }. Internal errors are logged, never sent. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) return void res.status(err.status).json({ error: { message: err.message } });
  if (err instanceof ZodError) return void res.status(400).json({ error: { message: err.issues[0]?.message ?? 'Dữ liệu không hợp lệ' } });
  console.error(err);
  res.status(500).json({ error: { message: 'Lỗi nội bộ của Mail Lab.' } });
};
