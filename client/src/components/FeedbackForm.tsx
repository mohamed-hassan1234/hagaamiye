import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CheckCircle2, Send } from 'lucide-react';
import { api } from '../lib/api';

const schema = z.object({ message: z.string().trim().min(3).max(2000), website: z.string().max(0).optional() });
type Form = z.infer<typeof schema>;

/** Optional anonymous feedback per campaign value. Not a vote; stores no personal data. */
export function FeedbackForm({ valueSlug }: { valueSlug?: string }) {
  const { t, i18n } = useTranslation();
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const { register, handleSubmit, formState, reset } = useForm<Form>({ resolver: zodResolver(schema) });

  const submit = handleSubmit(async (data) => {
    setError('');
    try {
      await api('/public/feedback', { body: { ...data, valueSlug: valueSlug ?? '', lang: i18n.language === 'en' ? 'en' : 'so' } });
      setDone(true);
      reset();
    } catch (e: any) {
      setError(e?.message ?? t('error'));
    }
  });

  if (done)
    return (
      <div className="card flex items-center gap-3 p-5 text-brand-deep" role="status">
        <CheckCircle2 className="h-6 w-6 shrink-0 text-brand-ink" aria-hidden />
        <p className="font-semibold">{t('feedbackThanks')}</p>
      </div>
    );

  return (
    <form onSubmit={submit} className="card p-5 text-left sm:p-6" noValidate>
      <h3 className="font-display text-lg font-bold text-brand-dark">{t('feedbackTitle')}</h3>
      <p className="mt-1 text-sm text-ink-muted">{t('feedbackIntro')}</p>
      <label htmlFor={`fb-${valueSlug}`} className="mt-4 block text-sm font-semibold">
        {t('feedbackMessage')}
      </label>
      <textarea
        id={`fb-${valueSlug}`}
        rows={4}
        maxLength={2000}
        className="mt-1.5 w-full resize-y rounded-xl border border-brand/20 bg-surface-alt px-3.5 py-3 text-base outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10"
        aria-invalid={!!formState.errors.message}
        {...register('message')}
      />
      {/* honeypot */}
      <input type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" {...register('website')} />
      {formState.errors.message && <p className="mt-1 text-sm text-red-700">3–2000</p>}
      {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-muted">
          {t('feedbackPrivacy')}{' '}
          <Link to="/privacy" className="font-semibold text-brand-ink underline-offset-2 hover:underline">
            {t('privacy')}
          </Link>
        </p>
        <button type="submit" className="btn-primary h-11" disabled={formState.isSubmitting}>
          <Send className="h-4 w-4" aria-hidden />
          {t('feedbackSubmit')}
        </button>
      </div>
    </form>
  );
}
