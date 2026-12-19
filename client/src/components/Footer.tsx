import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBoot, useL } from '../lib/bootstrap';

export function Footer() {
  const b = useBoot();
  const L = useL();
  const { t } = useTranslation();
  return (
    <footer className="mt-16 border-t border-brand/10 bg-surface-alt">
      <div className="container-page flex flex-col items-center gap-3 py-8 text-center">
        <p className="font-display text-sm font-bold text-brand-deep">{L(b.site.footer.text)}</p>
        <p className="flex flex-wrap justify-center gap-x-2 gap-y-1 text-xs font-semibold text-brand-ink">
          {b.site.hashtags.map((h) => (
            <span key={h}>{h}</span>
          ))}
        </p>
        {b.site.social.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-2">
            {b.site.social.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="pill hover:bg-brand-mint">
                  {s.label || s.platform}
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="max-w-2xl text-xs text-ink-muted">{L(b.site.footer.note)}</p>
        <Link to="/privacy" className="text-xs font-semibold text-ink-muted underline-offset-2 hover:text-brand-ink hover:underline">
          {t('privacy')}
        </Link>
      </div>
    </footer>
  );
}
