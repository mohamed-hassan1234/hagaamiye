import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { PageFallback } from '../App';

/** Shown while bootstrap content loads; offers a retry if the API is unreachable. */
export function BootError() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const fetching = useIsFetching({ queryKey: ['bootstrap'] });
  const failed = qc.getQueryState(['bootstrap', false])?.status === 'error' || qc.getQueryState(['bootstrap', true])?.status === 'error';
  if (fetching || !failed) return <PageFallback />;
  return (
    <div className="grid min-h-[100svh] place-items-center p-6 text-center">
      <div>
        <p className="font-display text-xl font-extrabold text-brand-dark">ZAKIYA</p>
        <p className="mt-2 text-ink-muted">{t('error')}</p>
        <button type="button" className="btn-primary mt-4" onClick={() => qc.invalidateQueries({ queryKey: ['bootstrap'] })}>{t('retry')}</button>
      </div>
    </div>
  );
}
