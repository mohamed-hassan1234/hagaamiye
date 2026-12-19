import { isPreviewMode } from './bootstrap';

type EventName = 'pageview' | 'video_play' | 'share' | 'poster_download' | 'intro_complete' | 'intro_skip' | 'value_open';

/** Cookie-less, anonymous aggregate counters. Never sends personal data. */
export function track(event: EventName, path = location.pathname) {
  if (isPreviewMode() || path.startsWith('/admin')) return;
  const body = JSON.stringify({ event, path: path.slice(0, 200) });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/v1/public/analytics', new Blob([body], { type: 'application/json' }));
      return;
    }
  } catch {
    /* fall through */
  }
  void fetch('/api/v1/public/analytics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
}
