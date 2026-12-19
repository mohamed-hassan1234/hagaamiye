import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import multer from 'multer';

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}
export const badRequest = (m: string, d?: unknown) => new HttpError(400, m, d);
export const notFound = (m = 'Not found') => new HttpError(404, m);
export const forbidden = (m = 'Forbidden') => new HttpError(403, m);
export const unauthorized = (m = 'Authentication required') => new HttpError(401, m);
export const conflict = (m: string, d?: unknown) => new HttpError(409, m, d);

export function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const r = schema.safeParse(data);
  if (!r.success) throw new HttpError(422, 'Validation failed', { ...r.error.flatten(), issues: r.error.issues.slice(0, 20).map((i) => ({ path: i.path, message: i.message })) });
  return r.data;
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  if (err instanceof ZodError) {
    res.status(422).json({ error: 'Validation failed', details: err.flatten() });
    return;
  }
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    res.status(status).json({ error: err.message, code: err.code });
    return;
  }
  const e = err as { name?: string; code?: number; message?: string; keyValue?: unknown; status?: number; type?: string };
  if (e?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request body too large' });
    return;
  }
  if (e?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON body' });
    return;
  }
  if (e?.code === 11000) {
    res.status(409).json({ error: 'Duplicate value', details: e.keyValue });
    return;
  }
  if (e?.name === 'CastError') {
    res.status(400).json({ error: 'Invalid identifier' });
    return;
  }
  if (e?.name === 'ValidationError') {
    res.status(422).json({ error: e.message });
    return;
  }
  console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  res.status(500).json({ error: 'Internal server error' });
}
