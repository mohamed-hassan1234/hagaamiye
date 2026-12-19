import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Header } from '../components/Header';
import { ZakiyaRevealScene } from '../intro/ZakiyaRevealScene';
import { useBoot, useL, usePortrait } from '../lib/bootstrap';
import { detectQuality } from '../lib/motion';
import { track } from '../lib/analytics';

const SEEN = 'zk_intro_seen';

export default function IntroPage() {
  const b = useBoot();
  const L = useL();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const replay = params.get('replay') === '1';
  const portrait = usePortrait();
  const { t } = useTranslation();
  const quality = useMemo(() => detectQuality(b.animation.quality), [b.animation.quality]);
  const [run, setRun] = useState(0);
  // V3: every visit / refresh of "/" plays the full intro. The old once-per-session flag only applies
  // when the CMS switches "Replay on homepage refresh" off.
  const replayOnRefresh = b.intro.replayOnRefresh !== false;
  const mode = useMemo(() => {
    if (quality === 'reduced') return 'fade' as const;
    if (!replay && !run && !replayOnRefresh && b.intro.mode === 'oncePerSession' && sessionStorage.getItem(SEEN) === '1') return 'static' as const;
    return 'animate' as const;
  }, [quality, replay, run, replayOnRefresh, b.intro.mode]);

  if (b.intro.mode === 'disabled' && !replay) return <Navigate to="/vision" replace />;

  const go = (href: string) => {
    sessionStorage.setItem(SEEN, '1');
    if (/^https?:/i.test(href)) window.location.href = href;
    else nav(href, { state: { fromIntro: true } });
  };

  return (
    <div className="flex min-h-[100svh] flex-col bg-white">
      <Header
        onSkip={() => {
          track('intro_skip');
          go('/vision');
        }}
      />
      <main id="main" className="relative flex flex-1 flex-col bg-atmosphere">
        <ZakiyaRevealScene
          key={`${replay ? 'replay' : 'intro'}-${run}`}
          mode={mode}
          quality={quality}
          portrait={portrait}
          focalX={portrait?.focalX ?? b.candidate.focalX}
          focalY={portrait?.focalY ?? b.candidate.focalY}
          name={L(b.candidate.name)}
          eyebrow={L(b.intro.eyebrow)}
          waveText={L(b.intro.waveText)}
          showWaveText={b.intro.showWaveText}
          showWaves={b.intro.showWaves !== false}
          showQuestionMark={b.intro.showQuestionMark !== false}
          question={L(b.intro.question ?? { so: 'MAXAAD KU DOORANAYSAA?', en: 'WHAT WILL YOU CHOOSE?' })}
          timing={b.intro.timing}
          replayLabel={t('replayIntro')}
          onReplay={() => setRun((n) => n + 1)}
          headline={L(b.intro.headline)}
          buttonLabel={L(b.intro.buttonLabel)}
          supporting={L(b.intro.supporting)}
          durationScale={b.intro.durationScale}
          intensity={b.animation.intensity}
          waveDensity={b.animation.waveDensity}
          colors={{ zA: b.animation.zColorA, zB: b.animation.zColorB, waveA: b.animation.waveColorA, waveB: b.animation.waveColorB, accent: b.animation.accentColor }}
          onComplete={() => {
            if (mode === 'animate') track('intro_complete');
            sessionStorage.setItem(SEEN, '1');
          }}
          onExplore={() => go(b.intro.buttonHref || '/vision')}
        />
      </main>
    </div>
  );
}
