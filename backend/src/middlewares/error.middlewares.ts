import type { ErrorRequestHandler } from 'express';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { AppError } from '../utils/appError.js';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) return void res.status(err.status).json({ error: { message: err.message } });
  console.error(err);
  res.status(HTTP_STATUS.BAD_GATEWAY).json({ error: { message: err instanceof Error ? err.message : 'Unknown error' } });
};
