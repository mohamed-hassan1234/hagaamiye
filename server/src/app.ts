import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { errorHandler, notFound } from './lib/errors.js';
import { loadSession, requireAuth, requireCsrf } from './lib/auth.js';
import { publicRouter } from './routes/public.js';
import { authRouter } from './routes/auth.js';
import { adminContentRouter } from './routes/adminContent.js';
import { adminMediaRouter } from './routes/adminMedia.js';
import { mediaRouter } from './routes/media.js';
import { renderPage } from './services/html.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'default-src': ["'self'"],
          'script-src': ["'self'", "'unsafe-inline'"], // inline bootstrap JSON payload
          'style-src': ["'self'", "'unsafe-inline'"],
          'img-src': ["'self'", 'data:', 'blob:'],
          'media-src': ["'self'", 'blob:'],
          'font-src': ["'self'", 'data:'],
          'connect-src': ["'self'"],
          'frame-src': ["'self'"],
          'frame-ancestors': ["'self'"],
          'object-src': ["'none'"],
          'upgrade-insecure-requests': config.isProd ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'same-site' },
      hsts: config.isProd ? undefined : false,
    }),
  );

  const allowed = new Set([config.publicOrigin, ...config.corsOrigins]);
  app.use(
    '/api',
    cors({
      origin: (origin, cb) => cb(null, !origin || allowed.has(origin)),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    }),
  );
  app.use(compression({ filter: (req, res) => !String(res.getHeader('Content-Type') ?? '').startsWith('video/') && compression.filter(req, res) }));
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(loadSession);

  app.get('/api/v1/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
  app.use('/api/v1/public', publicRouter);
  app.use('/api/v1/auth', authRouter);

  const adminLimiter = rateLimit({ windowMs: 60_000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false });
  app.use('/api/v1/admin', adminLimiter, requireAuth, requireCsrf, (_req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    next();
  });
  app.use('/api/v1/admin', adminContentRouter);
  app.use('/api/v1/admin', adminMediaRouter);
  app.use('/api', (_req, _res, next) => next(notFound('API route not found')));

  app.use('/media', mediaRouter);

  // Production: serve the built React app with per-route social meta tags.
  const indexHtml = path.join(config.clientDist, 'index.html');
  if (config.serveClient && fs.existsSync(indexHtml)) {
    app.use(
      '/assets',
      express.static(path.join(config.clientDist, 'assets'), { immutable: true, maxAge: '1y', index: false, fallthrough: false }),
    );
    app.use(express.static(config.clientDist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/|media\/).*/, async (req, res, next) => {
      try {
        const lang = req.query.lang === 'en' ? 'en' : 'so';
        const html = await renderPage(req.path, lang);
        res.setHeader('Cache-Control', 'no-cache');
        res.type('html').send(html);
      } catch (e) {
        next(e);
      }
    });
  }

  app.use(errorHandler);
  return app;
}
