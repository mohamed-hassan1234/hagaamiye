import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-[100svh] flex-col">
      <Header back="auto" />
      <main id="main" className="container-page flex flex-1 flex-col items-center justify-center py-16 text-center">
        <p className="font-display text-[clamp(4rem,10vw,7rem)] font-extrabold leading-none text-brand/20" aria-hidden="true">404</p>
        <h1 className="h2 mt-2">{t('notFound')}</h1>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to="/vision" className="btn-primary">{t('backToVision')}</Link>
          <Link to="/" className="btn-secondary">{t('goHome')}</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
