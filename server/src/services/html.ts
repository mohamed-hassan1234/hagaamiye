import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { Video, isVideoPublic } from '../models/media.js';
import { MediaAsset } from '../models/media.js';
import { buildBootstrap, cached } from './content.js';

let template: string | null = null;
function getTemplate() {
  if (template && config.isProd) return template;
  const built = path.join(config.clientDist, 'index.html');
  // before the first client build (development/tests) fall back to the source template
  template = fs.readFileSync(fs.existsSync(built) ? built : path.join(config.clientDist, '..', 'index.html'), 'utf8');
  return template;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** JSON safe to embed inside <script>. */
const jsonForScript = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

async function imageUrl(mediaId?: string | null) {
  if (!mediaId) return '';
  const m = await MediaAsset.findById(mediaId).lean();
  if (!m) return '';
  const jpgish = m.mime === 'image/jpeg' || m.mime === 'image/png' ? m.originalKey : m.variants?.find((v) => v.format === 'webp' && (v.width ?? 0) >= 960)?.key ?? m.originalKey;
  return `${config.publicOrigin}/media/${jpgish}`;
}

/**
 * Server-renders the document head (title, description, Open Graph, Twitter) per route so
 * social previews work without JavaScript, and embeds the published bootstrap payload.
 */
export async function renderPage(urlPath: string, lang: 'so' | 'en' = 'so') {
  const isAdmin = urlPath.startsWith('/admin');
  const boot: any = await cached('bootstrap', 60_000, () => buildBootstrap(false));
  const L = (o: any) => (o?.[lang] || o?.so || o?.en || '') as string;
  const site = boot.site;
  let title = L(site.seo?.title) || L(site.siteName);
  let description = L(site.seo?.description);
  let image = await cached(`og:${site.seo?.ogImageMediaId}`, 300_000, () => imageUrl(site.seo?.ogImageMediaId));
  let type = 'website';
  const name = L(boot.candidate?.name);

  const valueMatch = /^\/vision\/([a-z0-9-]+)\/?$/.exec(urlPath);
  const videoMatch = /^\/videos\/([a-z0-9-]+)\/?$/.exec(urlPath);
  if (valueMatch) {
    const v = boot.values.find((x: any) => x.slug === valueMatch[1]);
    if (v) {
      title = `${L(v.name)} — ${L(v.mainMessage)} · ${name}`;
      description = L(v.core);
    }
  } else if (videoMatch) {
    const v = await Video.findOne({ slug: videoMatch[1] }).lean();
    if (v && isVideoPublic(v as any)) {
      title = `${L(v.title)} · ${name}`;
      description = L(v.description) || description;
      const thumb = v.thumbnailVariants?.find((t) => t.format === 'jpg' && (t.width ?? 0) >= 960) ?? v.thumbnailVariants?.find((t) => t.format === 'jpg');
      if (thumb) image = `${config.publicOrigin}/media/${thumb.key}`;
      type = 'video.other';
    }
  } else if (urlPath === '/about') {
    title = `${name} — ${L(boot.candidate?.position)}`;
    description = L(boot.candidate?.biography).slice(0, 200) || description;
  } else if (urlPath === '/vision') {
    title = `${name} — ${L(boot.vision?.supporting)}`;
  } else if (urlPath === '/videos') {
    title = `${lang === 'so' ? 'Codka Zakiya — Fiidiyowyada' : "Zakiya's Voice — Videos"} · ${name}`;
  }

  // /vision: the portrait is the largest contentful paint, so start fetching it with the HTML.
  // The srcset/sizes mirror <Picture> exactly so the browser reuses this request (no double download).
  // Not on "/", where the portrait appears late in the intro and is not the LCP element.
  let preload = '';
  if (urlPath === '/vision') {
    const pid = boot.vision?.portraitMediaId || boot.candidate?.portraitMediaId;
    const m = pid ? boot.media?.[pid] : null;
    const set = (f: string) =>
      (m?.variants ?? [])
        .filter((v: any) => v.f === f)
        .sort((a: any, b: any) => a.w - b.w)
        .map((v: any) => `${v.url} ${v.w}w`)
        .join(', ');
    const fmt = set('avif') ? 'avif' : 'webp';
    if (m && set(fmt)) preload = `<link rel="preload" as="image" type="image/${fmt}" imagesrcset="${esc(set(fmt))}" imagesizes="(min-width: 1024px) 420px, (min-width: 768px) 40vw, 78vw" fetchpriority="high">`;
  }

  const canonical = `${config.publicOrigin}${urlPath}`;
  const head = [
    preload,
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    site.seo?.keywords ? `<meta name="keywords" content="${esc(site.seo.keywords)}">` : '',
    `<link rel="canonical" href="${esc(canonical)}">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:site_name" content="${esc(L(site.siteName))}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(canonical)}">`,
    `<meta property="og:locale" content="${lang === 'so' ? 'so_SO' : 'en_US'}">`,
    image ? `<meta property="og:image" content="${esc(image)}">` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    image ? `<meta name="twitter:image" content="${esc(image)}">` : '',
    isAdmin ? '<meta name="robots" content="noindex,nofollow">' : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  const favicon = site.faviconMediaId ? boot.media?.[site.faviconMediaId] : null;
  const faviconTag = favicon ? `<link rel="icon" href="${esc(favicon.variants?.find((v: any) => v.w <= 320)?.url ?? favicon.src)}">` : '';
  const bootScript = isAdmin ? '' : `<script>window.__BOOTSTRAP__=${jsonForScript(boot)}</script>`;

  return getTemplate()
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace('<!--app-head-->', head + (faviconTag ? '\n    ' + faviconTag : ''))
    .replace('<!--app-bootstrap-->', bootScript)
    .replace('<html lang="so">', `<html lang="${lang}">`);
}
