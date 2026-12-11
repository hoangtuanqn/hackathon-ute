import type { ErrorRequestHandler } from 'express';
import { HTTP_STATUS } from '../constants/httpStatus.js';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  console.error(err);
  res.status(HTTP_STATUS.BAD_GATEWAY).json({ error: { message: err instanceof Error ? err.message : 'Unknown error' } });
};
