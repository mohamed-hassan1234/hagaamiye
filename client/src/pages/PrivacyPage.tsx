import { useTranslation } from 'react-i18next';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';
import { useBoot, useL } from '../lib/bootstrap';

export default function PrivacyPage() {
  const b = useBoot();
  const L = useL();
  const { t } = useTranslation();
  return (
    <div className="flex min-h-[100svh] flex-col">
      <Header back="auto" />
      <main id="main" className="container-page flex-1 py-10">
        <article className="mx-auto max-w-2xl">
          <p className="eyebrow">{t('privacy')}</p>
          <h1 className="h1 mt-2">{L(b.site.privacy.title)}</h1>
          <p className="mt-5 whitespace-pre-line leading-relaxed text-ink-muted">{L(b.site.privacy.body)}</p>
        </article>
      </main>
      <Footer />
    </div>
  );
}
