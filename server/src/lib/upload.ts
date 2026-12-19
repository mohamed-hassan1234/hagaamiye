import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import type { NextFunction, Request, Response } from 'express';
import { config } from '../config.js';
import { tmpDir } from './storage.js';

const disk = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, tmpDir),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname).slice(0, 8).replace(/[^.\w]/g, '')}`),
});

export const uploadVideo = multer({ storage: disk, limits: { fileSize: config.videoMaxBytes, files: 1 } });
export const uploadImages = multer({ storage: disk, limits: { fileSize: config.imageMaxBytes, files: 20 } });
export const uploadSmall = multer({ storage: disk, limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

/** Always remove temp upload files when the request ends (success or error). */
export function cleanupUploads(req: Request, res: Response, next: NextFunction) {
  res.on('close', () => {
    const files: Express.Multer.File[] = [];
    if (req.file) files.push(req.file);
    if (Array.isArray(req.files)) files.push(...req.files);
    for (const f of files) void fsp.rm(f.path, { force: true }).catch(() => {});
  });
  next();
}
