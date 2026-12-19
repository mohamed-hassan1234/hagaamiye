import { valueHref } from '../lib/openValue';
import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Check, Lightbulb } from 'lucide-react';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { Icon } from '../components/Icon';
import { FeedbackForm } from '../components/FeedbackForm';
import { finishValueTransition } from '../components/transition';
import { useBoot, useL } from '../lib/bootstrap';
import { readDone } from '../roadmap/hooks';
import { ZRoadmap } from '../roadmap/ZRoadmap';

/**
 * A campaign value: THE LIVING Z roadmap (scroll-driven, five stages from the CMS), then the proposed
 * initiatives, the anonymous feedback form and the links to the other values.
 */
export default function ChapterPage() {
  const { slug = '' } = useParams();
  const b = useBoot();
  const L = useL();
  const { t } = useTranslation();
  const nav = useNavigate();
  const index = b.values.findIndex((v) => v.slug === slug);
  const value = b.values[index];
  const [done, setDone] = useState<string[]>(readDone);

  useEffect(() => {
    finishValueTransition();
  }, []);
  useEffect(() => {
    setDone(readDone());
  }, [slug]);

  if (!value) return <Navigate to="/vision" replace />;
  const nextValue = b.values[(index + 1) % b.values.length];

  return (
    <div className="flex min-h-[100svh] flex-col">
      <Header back="auto" />
      <main id="main" className="flex-1">
        <ZRoadmap key={value.slug} value={value} index={index} nextValue={nextValue} />

        <section className="container-page mt-8" aria-label={t('initiatives')}>
          <div className="mx-auto max-w-3xl">
            {value.initiatives.length > 0 && (
              <div className="mt-10">
                <h2 className="eyebrow text-center">{t('initiatives')}</h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {value.initiatives.map((it, i) => (
                    <li key={i} className="card flex gap-3 p-4">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-mint text-brand-ink">
                        <Lightbulb className="h-4 w-4" aria-hidden />
                      </span>
                      <span>
                        <span className="block font-display font-extrabold text-brand-dark">{L(it.title)}</span>
                        <span className="mt-1 block text-sm leading-relaxed text-ink-muted">{L(it.body)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div id="feedback" className="mt-10 scroll-mt-24">
              <FeedbackForm valueSlug={value.slug} />
            </div>

            <nav aria-label={t('exploreValues')} className="mt-10 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {b.values.map((v) => (
                <a
                  key={v.slug}
                  href={valueHref(v.slug)}
                  aria-current={v.slug === value.slug ? 'page' : undefined}
                  className={`flex items-center gap-2 rounded-2xl border p-2.5 text-sm font-bold transition focus-ring ${v.slug === value.slug ? 'border-brand bg-brand-mint text-brand-deep' : 'border-brand/15 bg-white text-ink hover:border-brand/40'}`}
                >
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-brand-ink">
                    <Icon name={v.icon} className="h-4 w-4" />
                  </span>
                  {L(v.name)}
                  {done.includes(v.slug) && v.slug !== value.slug && (
                    <>
                      <Check className="ml-auto h-4 w-4 text-brand" aria-hidden />
                      <span className="sr-only">{t('roadmapDone')}</span>
                    </>
                  )}
                </a>
              ))}
            </nav>
            <div className="mt-6 flex justify-center">
              <button type="button" className="btn-ghost" onClick={() => nav('/vision')}>
                <ArrowLeft className="h-4 w-4" aria-hidden /> {t('backToVision')}
              </button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
