import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, Share2, MessageCircle } from 'lucide-react';
import { track } from '../lib/analytics';

/** User-initiated sharing only: native share sheet, WhatsApp link, copy link. */
export function ShareMenu({ title, text, url, compact, className = '' }: { title: string; text?: string; url?: string; compact?: boolean; className?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const href = url ?? window.location.href.split('?')[0];
  const canNative = typeof navigator !== 'undefined' && !!navigator.share;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const native = async () => {
    try {
      await navigator.share({ title, text, url: href });
      track('share');
    } catch {
      /* user cancelled */
    }
    setOpen(false);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(href);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = href;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    track('share');
    window.setTimeout(() => setCopied(false), 1800);
  };
  const wa = `https://wa.me/?text=${encodeURIComponent(`${text ? text + ' ' : ''}${href}`)}`;

  return (
    <div ref={box} className={`relative inline-block ${className}`}>
      <button type="button" className={compact ? 'btn-ghost h-10 w-10 min-h-0 p-0' : 'btn-secondary'} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} aria-label={t('share')}>
        <Share2 className="h-4 w-4" aria-hidden />
        {!compact && t('share')}
      </button>
      {open && (
        <div role="menu" className="absolute bottom-full right-0 z-overlay mb-2 w-56 rounded-2xl border border-brand/10 bg-white p-1.5 shadow-soft sm:bottom-auto sm:top-full sm:mb-0 sm:mt-2">
          {canNative && (
            <button role="menuitem" type="button" onClick={native} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-brand-mint">
              <Share2 className="h-4 w-4 text-brand-ink" aria-hidden /> {t('nativeShare')}
            </button>
          )}
          <a role="menuitem" href={wa} target="_blank" rel="noopener noreferrer" onClick={() => { track('share'); setOpen(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-brand-mint">
            <MessageCircle className="h-4 w-4 text-brand-ink" aria-hidden /> {t('whatsapp')}
          </a>
          <button role="menuitem" type="button" onClick={copy} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-brand-mint">
            {copied ? <Check className="h-4 w-4 text-brand-ink" aria-hidden /> : <Copy className="h-4 w-4 text-brand-ink" aria-hidden />}
            {copied ? t('copied') : t('copyLink')}
          </button>
        </div>
      )}
      <span className="sr-only" aria-live="polite">{copied ? t('copied') : ''}</span>
    </div>
  );
}
