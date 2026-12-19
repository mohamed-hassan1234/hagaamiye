import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useBoot, useL, useMedia } from '../lib/bootstrap';
import { setLanguage } from '../lib/i18n';
import { bestUrl } from './Picture';
import type { Lang } from '../lib/types';

export function LanguageSwitch() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'so';
  return (
    <div role="group" aria-label={t('language')} className="flex items-center rounded-full border border-brand/15 bg-white p-0.5">
      {(['so', 'en'] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={lang === l}
          onClick={() => setLanguage(l)}
          className={`h-8 min-w-[40px] rounded-full px-2.5 font-display text-xs font-bold uppercase tracking-wider transition focus-ring ${
            lang === l ? 'bg-brand-ink text-white shadow-sm' : 'text-ink-muted hover:text-brand-deep'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

/**
 * Compact header preserved from the reference: crest + position + university on the left,
 * language switch (+ skip intro on "/" or back link on inner pages) on the right.
 */
export function Header({ onSkip, back }: { onSkip?: () => void; back?: { to: string; label: string } | 'auto' }) {
  const b = useBoot();
  const L = useL();
  const { t } = useTranslation();
  const logo = useMedia(b.site.logoMediaId);
  const loc = useLocation();
  const nav = useNavigate();
  const backTarget = back === 'auto' ? { to: '/vision', label: t('backToVision') } : back;

  return (
    <header className="sticky top-0 z-header border-b border-brand/10 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85" style={{ height: 'var(--header-h)' }}>
      <a href="#main" className="sr-only-focusable absolute left-2 top-2 z-toast rounded bg-white px-3 py-2 text-sm font-semibold text-brand-deep shadow">
        {t('skipToContent')}
      </a>
      <div className="container-page flex h-full items-center justify-between gap-3">
        <Link to={loc.pathname === '/' ? '/' : '/vision'} className="flex min-w-0 items-center gap-2.5 focus-ring rounded-lg">
          {logo ? (
            <img src={bestUrl(logo, 120)} alt="" width={40} height={40} className="h-9 w-9 shrink-0 rounded-md object-contain sm:h-10 sm:w-10" />
          ) : (
            <span className="grid h-9 w-9 place-items-center rounded-md bg-brand-ink font-display font-extrabold text-white">Z</span>
          )}
          <span className="min-w-0 leading-tight">
            <span className="sr-only sm:not-sr-only sm:block sm:truncate font-display text-[13px] font-bold text-ink md:max-w-[420px] lg:max-w-none">{L(b.site.header.positionTitle)}</span>
            <span className="block truncate text-[12px] font-semibold text-brand-ink sm:text-[11.5px]">{L(b.site.header.universityName)}</span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          {b.site.header.showLanguageSwitch && <LanguageSwitch />}
          {onSkip && (
            <button type="button" onClick={onSkip} className="btn-secondary h-9 min-h-0 px-3 text-xs sm:px-4">
              <span>{t('skipIntro')}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
          {backTarget && (
            <button type="button" onClick={() => (window.history.length > 1 && back === 'auto' ? nav(-1) : nav(backTarget.to))} className="btn-ghost hidden h-9 min-h-0 sm:inline-flex">
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {backTarget.label}
            </button>
          )}
        </div>
      </div>
      {b.preview && (
        <div className="absolute inset-x-0 top-full bg-gold/90 py-0.5 text-center text-[11px] font-bold uppercase tracking-widest text-brand-dark">{t('previewMode')}</div>
      )}
    </header>
  );
}
