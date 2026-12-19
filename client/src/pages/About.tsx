import { useTranslation } from 'react-i18next';
import { Modal } from '../components/Modal';
import { Picture } from '../components/Picture';
import { VideoPlayer } from '../components/VideoPlayer';
import { useBoot, useL, usePortrait } from '../lib/bootstrap';
import type { L } from '../lib/types';

function ListSection({ title, items }: { title: string; items: L[] }) {
  const Lx = useL();
  const list = items.filter((i) => Lx(i).trim());
  if (!list.length) return null;
  return (
    <section className="mt-6">
      <h3 className="eyebrow">{title}</h3>
      <ul className="mt-3 space-y-2">
        {list.map((i, k) => (
          <li key={k} className="flex gap-3 rounded-xl bg-surface-alt p-3 text-[15px] leading-relaxed">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
            <span>{Lx(i)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Baro Zakiya" — candidate biography. Sections without approved content are hidden. */
export function AboutContent() {
  const b = useBoot();
  const L = useL();
  const { t } = useTranslation();
  const c = b.candidate;
  const portrait = usePortrait();
  const photos = c.photoMediaIds.map((id) => b.media[id]).filter(Boolean);
  return (
    <article className="pb-8">
      <div className="relative bg-gradient-to-b from-brand-mint to-white px-5 pb-6 pt-10 sm:px-8">
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-end sm:text-left">
          {portrait && (
            <div className="arch h-44 w-36 shrink-0 overflow-hidden bg-white ring-1 ring-brand/10 sm:h-52 sm:w-[168px]">
              <Picture media={portrait} sizes="180px" className="h-full w-full object-cover mix-blend-multiply" useFocal />
            </div>
          )}
          <div>
            <p className="eyebrow">{t('aboutTitle')}</p>
            <h2 id="about-title" className="h2 mt-1.5">
              {L(c.name)}
            </h2>
            <dl className="mt-3 grid gap-1 text-sm">
              <div>
                <dt className="sr-only">{t('position')}</dt>
                <dd className="font-semibold text-ink">{L(c.position)}</dd>
              </div>
              <div className="flex flex-wrap justify-center gap-x-3 text-ink-muted sm:justify-start">
                <dt className="sr-only">{t('university')}</dt>
                <dd>{L(c.university)}</dd>
                <dt className="sr-only">{t('academicYear')}</dt>
                <dd>· {c.academicYear}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
      <div className="px-5 sm:px-8">
        {L(c.biography) && (
          <section className="mt-4">
            <h3 className="eyebrow">{t('biography')}</h3>
            <p className="mt-2 whitespace-pre-line text-[15.5px] leading-relaxed text-ink">{L(c.biography)}</p>
          </section>
        )}
        {L(c.personalMessage) && (
          <section className="mt-6">
            <h3 className="eyebrow">{t('personalMessage')}</h3>
            <blockquote className="mt-2 rounded-2xl border-l-4 border-brand bg-brand-mint/60 p-4 font-display text-[15.5px] font-semibold leading-relaxed text-brand-dark">{L(c.personalMessage)}</blockquote>
          </section>
        )}
        {c.introVideo && (
          <section className="mt-6">
            <h3 className="eyebrow">{t('introVideo')}</h3>
            <VideoPlayer video={c.introVideo} className="mt-3" />
          </section>
        )}
        <ListSection title={t('principles')} items={c.principles} />
        <ListSection title={t('education')} items={c.education} />
        <ListSection title={t('experience')} items={c.experience} />
        <ListSection title={t('achievements')} items={c.achievements} />
        {photos.length > 0 && (
          <section className="mt-6">
            <h3 className="eyebrow">{t('photos')}</h3>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {photos.map((m) => (
                <Picture key={m.id} media={m} sizes="(min-width: 640px) 220px, 45vw" className="aspect-square w-full rounded-xl object-cover" useFocal />
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}

export function AboutModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} labelledBy="about-title">
      <AboutContent />
    </Modal>
  );
}
