import { useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { bestUrl } from '../components/Picture';
import { ICON_NAMES, Icon } from '../components/Icon';
import type { L } from '../lib/types';
import { Card, ColorInput, LInput, ListEditor, NumberInput, PageHeader, Select, TextInput, Toggle, emptyL, getAt, setAt } from './ui';
import { DraftBar, EditorLayout, PreviewPane, RevisionsPanel, useEntity } from './content';
import { FocalPicker, MediaField, useMediaById } from './media';
import { useCan } from './session';

type Key = 'site' | 'intro' | 'animation' | 'candidate' | 'vision';
const SETTINGS_KEYS: Key[] = ['site', 'intro', 'animation'];

/** Shared shell for singleton editors. `render` receives a bound getter/setter for the draft. */
function SingletonEditor({ k, title, subtitle, previewPath, render }: { k: Key; title: string; subtitle?: string; previewPath?: string; render: (get: (p: string) => any, set: (p: string, v: unknown) => void) => React.ReactNode }) {
  const can = useCan();
  const e = useEntity<any>(`/admin/content/${k}`, ['admin', 'content', k]);
  const [preview, setPreview] = useState(false);
  const [history, setHistory] = useState(false);
  const canWrite = can(SETTINGS_KEYS.includes(k) ? 'settings:write' : 'content:write');
  const canPublish = can('content:publish') && (!SETTINGS_KEYS.includes(k) || can('settings:write'));
  const get = (p: string) => getAt(e.local, p);
  const set = (p: string, v: unknown) => e.setLocal((d: any) => setAt(d, p, v));
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />
      {!e.local ? (
        <p className="text-sm text-ink-muted" role="status">{e.q.isError ? 'Could not load content.' : 'Loading…'}</p>
      ) : (
        <EditorLayout
          bar={<DraftBar e={e} canWrite={canWrite} canPublish={canPublish} onPreview={previewPath ? () => setPreview((p) => !p) : undefined} previewOn={preview} onHistory={() => setHistory(true)} />}
          preview={preview && previewPath ? <PreviewPane path={previewPath} /> : undefined}
        >
          <fieldset disabled={!canWrite} className="space-y-5 disabled:opacity-80">{render(get, set)}</fieldset>
        </EditorLayout>
      )}
      <RevisionsPanel open={history} onClose={() => setHistory(false)} entityType={k} entityId={k} onRestored={() => void e.reload()} />
    </>
  );
}

/* ---------------- Site settings (split into focused modules) ---------------- */
export type SiteSection = 'identity' | 'header' | 'footer' | 'navigation' | 'seo' | 'privacy';

export function SiteEditor({ section }: { section: SiteSection }) {
  const titles: Record<SiteSection, [string, string, string]> = {
    identity: ['Site identity', 'Name, campaign identity, hashtags, logo and the rotating campaign phrases.', '/vision'],
    header: ['Header', 'The compact header shown on every page.', '/vision'],
    footer: ['Footer & social links', 'Footer text and social media links.', '/vision'],
    navigation: ['Navigation', 'Secondary navigation links shown under the four values.', '/vision'],
    seo: ['SEO & social sharing', 'Search titles, descriptions and the image shown when links are shared. These are rendered on the server so they work without JavaScript.', '/'],
    privacy: ['Privacy notice', 'Shown at /privacy and linked from the footer.', '/privacy'],
  };
  const [title, subtitle, path] = titles[section];
  return (
    <SingletonEditor
      key={section}
      k="site"
      title={title}
      subtitle={subtitle}
      previewPath={path}
      render={(get, set) => (
        <>
          {section === 'identity' && (
            <Card>
              <LInput label="Site name" value={get('siteName')} onChange={(v) => set('siteName', v)} />
              <LInput label="Campaign identity" value={get('campaignIdentity')} onChange={(v) => set('campaignIdentity', v)} />
              <TextInput label="Hashtags (comma separated)" value={(get('hashtags') ?? []).join(', ')} onChange={(v) => set('hashtags', v.split(',').map((s) => s.trim()).filter(Boolean))} />
              <Select label="Default language" value={get('defaultLanguage') ?? 'so'} onChange={(v) => set('defaultLanguage', v)} options={[{ value: 'so', label: 'Somali' }, { value: 'en', label: 'English' }]} />
              <div className="grid gap-4 sm:grid-cols-2">
                <MediaField label="Logo / crest" value={get('logoMediaId')} onChange={(v) => set('logoMediaId', v)} />
                <MediaField label="Favicon (optional)" value={get('faviconMediaId')} onChange={(v) => set('faviconMediaId', v)} />
              </div>
              <ListEditor<L> label="Campaign phrases" items={get('phrases') ?? []} onChange={(v) => set('phrases', v)} make={emptyL} render={(it, s) => <LInput label="Phrase" value={it} onChange={s} />} addLabel="Add phrase" />
            </Card>
          )}
          {section === 'header' && (
            <Card>
              <LInput label="Position title" value={get('header.positionTitle')} onChange={(v) => set('header.positionTitle', v)} />
              <LInput label="University name" value={get('header.universityName')} onChange={(v) => set('header.universityName', v)} />
              <Toggle label="Show the SO / EN language switch" checked={get('header.showLanguageSwitch') !== false} onChange={(v) => set('header.showLanguageSwitch', v)} />
            </Card>
          )}
          {section === 'footer' && (
            <>
              <Card title="Footer">
                <LInput label="Footer line" value={get('footer.text')} onChange={(v) => set('footer.text', v)} />
                <LInput label="Small print" value={get('footer.note')} onChange={(v) => set('footer.note', v)} />
              </Card>
              <Card title="Social links">
                <ListEditor<any>
                  label="Links"
                  items={get('social') ?? []}
                  onChange={(v) => set('social', v)}
                  make={() => ({ platform: 'facebook', url: 'https://', label: '' })}
                  max={12}
                  render={(it, s) => (
                    <div className="grid gap-2 sm:grid-cols-3">
                      <Select label="Platform" value={it.platform} onChange={(v) => s({ ...it, platform: v })} options={['facebook', 'tiktok', 'instagram', 'youtube', 'x', 'whatsapp', 'telegram', 'website'].map((p) => ({ value: p, label: p }))} />
                      <TextInput label="URL (https://…)" value={it.url} onChange={(v) => s({ ...it, url: v })} />
                      <TextInput label="Label" value={it.label} onChange={(v) => s({ ...it, label: v })} />
                    </div>
                  )}
                />
              </Card>
            </>
          )}
          {section === 'navigation' && (
            <Card>
              <ListEditor<any>
                label="Navigation links"
                items={get('navigation') ?? []}
                onChange={(v) => set('navigation', v)}
                make={() => ({ key: `link-${Date.now().toString(36)}`, label: emptyL(), href: '/', icon: 'link', visible: true })}
                max={20}
                render={(it, s) => (
                  <div className="space-y-2">
                    <LInput label="Label" value={it.label} onChange={(v) => s({ ...it, label: v })} />
                    <div className="grid gap-2 sm:grid-cols-3">
                      <TextInput label="Link (/path or https://…)" value={it.href} onChange={(v) => s({ ...it, href: v })} />
                      <Select label="Icon" value={it.icon} onChange={(v) => s({ ...it, icon: v })} options={ICON_NAMES.map((n) => ({ value: n, label: n }))} />
                      <div className="flex items-end gap-2 pb-2"><Icon name={it.icon} className="h-5 w-5 text-brand-ink" /><Toggle label="Visible" checked={it.visible} onChange={(v) => s({ ...it, visible: v })} /></div>
                    </div>
                  </div>
                )}
              />
            </Card>
          )}
          {section === 'seo' && (
            <Card>
              <LInput label="Page title" value={get('seo.title')} onChange={(v) => set('seo.title', v)} hint="About 50–60 characters." />
              <LInput label="Description" multiline value={get('seo.description')} onChange={(v) => set('seo.description', v)} hint="About 140–160 characters. Used by search engines and link previews." />
              <TextInput label="Keywords" value={get('seo.keywords')} onChange={(v) => set('seo.keywords', v)} />
              <MediaField label="Social share image" value={get('seo.ogImageMediaId')} onChange={(v) => set('seo.ogImageMediaId', v)} hint="Shown on WhatsApp, Facebook and X when the link is shared. Use a landscape image (about 1200×630) for the best result." />
            </Card>
          )}
          {section === 'privacy' && (
            <Card>
              <LInput label="Title" value={get('privacy.title')} onChange={(v) => set('privacy.title', v)} />
              <LInput label="Notice" multiline rows={10} value={get('privacy.body')} onChange={(v) => set('privacy.body', v)} hint="Plain text. Blank lines separate paragraphs." />
            </Card>
          )}
        </>
      )}
    />
  );
}

/* ---------------- Introduction ---------------- */
export function IntroEditor() {
  return (
    <SingletonEditor
      k="intro"
      title="Introduction (Z reveal)"
      subtitle="Texts and behaviour of the cinematic opening at /: voice waves → question mark → question → Z → portrait. Timing follows the approved choreography; the scales only stretch or compress each act."
      previewPath="/?replay=1"
      render={(get, set) => (
        <>
          <Card title="Behaviour">
            <Select label="When to play" value={get('mode')} onChange={(v) => set('mode', v)} options={[{ value: 'oncePerSession', label: 'Every visit to / (with “replay on refresh”) or once per session' }, { value: 'always', label: 'Every visit to /' }, { value: 'disabled', label: 'Disabled — go straight to the vision page' }]} />
            <Toggle label="Replay the full introduction whenever / is loaded or refreshed" checked={get('replayOnRefresh') !== false} onChange={(v) => set('replayOnRefresh', v)} hint="Recommended. Turn off to show the finished composition after the first viewing in a browser session. Other pages (/vision, values) never show the intro." />
            <NumberInput label="Overall duration scale" value={get('durationScale') ?? 1} min={0.5} max={2} step={0.05} onChange={(v) => set('durationScale', v)} hint="1 = about 10 seconds. Visitors can always skip." />
            <Toggle label="Show the voice waves" checked={get('showWaves') !== false} onChange={(v) => set('showWaves', v)} />
            <Toggle label="Show the question mark and question" checked={get('showQuestionMark') !== false} onChange={(v) => set('showQuestionMark', v)} />
            <Toggle label="Show the line of text during the voice waves" checked={get('showWaveText')} onChange={(v) => set('showWaveText', v)} />
            <p className="text-xs text-ink-muted">Visitors who prefer reduced motion always get a short crossfade to the final composition. Wave colours, density and intensity are under Animation &amp; motion.</p>
          </Card>
          <Card title="Act timing">
            <p className="text-xs text-ink-muted">1 = the approved pace. Lower is faster, higher is slower (0.5–2).</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <NumberInput label="Voice waves" value={get('timing.voice') ?? 1} min={0.5} max={2} step={0.05} onChange={(v) => set('timing.voice', v)} />
              <NumberInput label="Question mark & question" value={get('timing.question') ?? 1} min={0.5} max={2} step={0.05} onChange={(v) => set('timing.question', v)} />
              <NumberInput label="Question mark → Z" value={get('timing.z') ?? 1} min={0.5} max={2} step={0.05} onChange={(v) => set('timing.z', v)} />
              <NumberInput label="Portrait reveal" value={get('timing.reveal') ?? 1} min={0.5} max={2} step={0.05} onChange={(v) => set('timing.reveal', v)} />
            </div>
          </Card>
          <Card title="Texts">
            <LInput label="Eyebrow" value={get('eyebrow')} onChange={(v) => set('eyebrow', v)} />
            <LInput label="Wave text" value={get('waveText')} onChange={(v) => set('waveText', v)} />
            <LInput label="Headline ribbon" value={get('headline')} onChange={(v) => set('headline', v)} />
            <LInput label="Button label" value={get('buttonLabel')} onChange={(v) => set('buttonLabel', v)} />
            <TextInput label="Button link" value={get('buttonHref')} onChange={(v) => set('buttonHref', v)} />
            <LInput label="Supporting line" value={get('supporting')} onChange={(v) => set('supporting', v)} />
            <LInput label="Question (shown under the question mark)" value={get('question')} onChange={(v) => set('question', v)} hint="Default: MAXAAD KU DOORANAYSAA? — alternative: MAXAAD KU DOORANAYSAA ZAKIYA?" />
          </Card>
        </>
      )}
    />
  );
}

/* ---------------- Animation ---------------- */
export function AnimationEditor() {
  return (
    <SingletonEditor
      k="animation"
      title="Animation & motion"
      subtitle="Colours and motion quality. Visitors who prefer reduced motion always get a simple crossfade regardless of these settings."
      previewPath="/?replay=1"
      render={(get, set) => (
        <>
          <Card title="Motion">
            <Select label="Quality" value={get('quality')} onChange={(v) => set('quality', v)} hint="Auto picks HIGH, BALANCED or LITE from the visitor's device and connection." options={[{ value: 'auto', label: 'Auto (recommended)' }, { value: 'high', label: 'High' }, { value: 'balanced', label: 'Balanced' }, { value: 'lite', label: 'Lite' }]} />
            <NumberInput label="Wave intensity" value={get('intensity')} min={0} max={1.5} step={0.05} onChange={(v) => set('intensity', v)} />
            <NumberInput label="Number of voice strands" value={get('waveDensity')} min={8} max={32} onChange={(v) => set('waveDensity', Math.round(v))} hint="Upper limit on large screens; phones and low-power devices automatically use fewer." />
            <Toggle label="Decorative particles in chapter illustrations (high quality only)" checked={get('chapterParticles')} onChange={(v) => set('chapterParticles', v)} />
          </Card>
          <Card title="Colours">
            <div className="grid gap-4 sm:grid-cols-2">
              <ColorInput label="Z colour A" value={get('zColorA')} onChange={(v) => set('zColorA', v)} />
              <ColorInput label="Z colour B" value={get('zColorB')} onChange={(v) => set('zColorB', v)} />
              <ColorInput label="Wave colour A" value={get('waveColorA')} onChange={(v) => set('waveColorA', v)} />
              <ColorInput label="Wave colour B" value={get('waveColorB')} onChange={(v) => set('waveColorB', v)} />
              <ColorInput label="Accent" value={get('accentColor')} onChange={(v) => set('accentColor', v)} />
            </div>
          </Card>
        </>
      )}
    />
  );
}

/* ---------------- Candidate ---------------- */
function PortraitFocal({ id, x, y, onChange }: { id: string | null; x: number; y: number; onChange: (x: number, y: number) => void }) {
  const m = useMediaById(id);
  if (!m) return null;
  return <FocalPicker media={m} x={x} y={y} onChange={onChange} />;
}

function VideoSelect({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const q = useQuery({ queryKey: ['admin', 'videos', 'all'], queryFn: () => api<{ items: { id: string; title: L; status: string; publishState: string }[] }>('/admin/videos') });
  return (
    <Select
      label="Introduction video"
      value={value ?? ''}
      onChange={(v) => onChange(v || null)}
      hint="Shown in “Baro Zakiya”. Only published videos are visible to the public."
      options={[{ value: '', label: '— none —' }, ...(q.data?.items ?? []).map((v) => ({ value: v.id, label: `${v.title.so || v.title.en} (${v.publishState})` }))]}
    />
  );
}

const lList = (label: string, get: (p: string) => any, set: (p: string, v: unknown) => void, path: string, hint?: string) => (
  <ListEditor<L> label={label} items={get(path) ?? []} onChange={(v) => set(path, v)} make={emptyL} render={(it, s) => <LInput label={hint ?? 'Entry'} value={it} onChange={s} multiline rows={2} />} addLabel="Add entry" />
);

export function CandidateEditor({ section }: { section: 'profile' | 'portrait' }) {
  return (
    <SingletonEditor
      key={section}
      k="candidate"
      title={section === 'profile' ? 'Candidate profile' : 'Portrait & photos'}
      subtitle={section === 'profile' ? 'Shown in “Baro Zakiya”. Sections left empty are hidden. Only add verified, approved information.' : 'The main portrait is used in the intro and on the vision page. Set the focal point so the face stays visible on every crop.'}
      previewPath="/about"
      render={(get, set) =>
        section === 'profile' ? (
          <>
            <Card title="Identity">
              <LInput label="Full name" value={get('name')} onChange={(v) => set('name', v)} />
              <LInput label="Short name" value={get('shortName')} onChange={(v) => set('shortName', v)} />
              <LInput label="Position" value={get('position')} onChange={(v) => set('position', v)} />
              <LInput label="University" value={get('university')} onChange={(v) => set('university', v)} />
              <TextInput label="Academic year" value={get('academicYear')} onChange={(v) => set('academicYear', v)} />
            </Card>
            <Card title="Story">
              <LInput label="Biography" multiline rows={6} value={get('biography')} onChange={(v) => set('biography', v)} />
              <LInput label="Personal message" multiline rows={5} value={get('personalMessage')} onChange={(v) => set('personalMessage', v)} />
              <VideoSelect value={get('introVideoId')} onChange={(v) => set('introVideoId', v)} />
            </Card>
            <Card title="Lists">
              {lList('Leadership principles', get, set, 'principles')}
              {lList('Education', get, set, 'education')}
              {lList('Experience', get, set, 'experience')}
              {lList('Achievements', get, set, 'achievements')}
            </Card>
          </>
        ) : (
          <>
            <Card title="Main portrait">
              <MediaField label="Portrait" value={get('portraitMediaId')} onChange={(v) => set('portraitMediaId', v)} hint="A tall photo on a plain light background works best (it is blended onto the mint arch)." />
              <PortraitFocal id={get('portraitMediaId')} x={get('focalX')} y={get('focalY')} onChange={(x, y) => { set('focalX', x); set('focalY', y); }} />
            </Card>
            <Card title="Additional photos">
              <ListEditor<string>
                label="Photos shown in “Baro Zakiya”"
                items={get('photoMediaIds') ?? []}
                onChange={(v) => set('photoMediaIds', v)}
                make={() => ''}
                max={30}
                addLabel="Add photo"
                render={(it, s) => <MediaField label="Photo" value={it || null} onChange={(v) => s(v ?? '')} />}
              />
            </Card>
          </>
        )
      }
    />
  );
}

/* ---------------- Vision ---------------- */
type Anchor = { x: number; y: number; tx?: number; ty?: number };

/** Drag value nodes and their connector targets around the portrait. Coordinates are % of the portrait box. */
function AnchorEditor({ portraitId, focalX, focalY, anchors, keys, onChange }: { portraitId: string | null; focalX: number; focalY: number; anchors: Record<string, Anchor>; keys: { key: string; label: string; target: boolean }[]; onChange: (a: Record<string, Anchor>) => void }) {
  const m = useMediaById(portraitId);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ key: string; part: 'node' | 'target' } | null>(null);
  const [sel, setSel] = useState(keys[0]?.key);
  const pos = (e: RPointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: Math.round(((e.clientX - r.left) / r.width) * 100), y: Math.round(((e.clientY - r.top) / r.height) * 100) };
  };
  const update = (key: string, patch: Partial<Anchor>) => onChange({ ...anchors, [key]: { ...(anchors[key] ?? { x: 50, y: 50 }), ...patch } });
  const clampN = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const move = (e: RPointerEvent) => {
    if (!drag.current) return;
    const p = pos(e);
    if (drag.current.part === 'node') update(drag.current.key, { x: clampN(p.x, -40, 140), y: clampN(p.y, -40, 140) });
    else update(drag.current.key, { tx: clampN(p.x, 0, 100), ty: clampN(p.y, 0, 100) });
  };
  const a = anchors[sel] ?? { x: 50, y: 50 };
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="overflow-hidden rounded-2xl bg-brand-mint/40 px-[22%] py-10" onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerLeave={() => (drag.current = null)}>
        <div ref={box} className="relative mx-auto aspect-[4/5] w-full max-w-[300px] touch-none select-none">
          <div className="absolute inset-0 overflow-hidden rounded-t-full rounded-b-2xl bg-white ring-1 ring-brand/20">
            {m && <img src={bestUrl(m, 640)} alt="" draggable={false} className="h-full w-full object-cover mix-blend-multiply" style={{ objectPosition: `${focalX}% ${focalY}%` }} />}
          </div>
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {keys.filter((k) => k.target).map((k) => {
              const an = anchors[k.key];
              if (!an) return null;
              return <line key={k.key} x1={an.x} y1={an.y} x2={an.tx ?? 50} y2={an.ty ?? 50} stroke="#109C55" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />;
            })}
          </svg>
          {keys.map((k) => {
            const an = anchors[k.key] ?? { x: 50, y: 50 };
            return (
              <div key={k.key}>
                <button
                  type="button"
                  onPointerDown={(e) => { e.preventDefault(); setSel(k.key); drag.current = { key: k.key, part: 'node' }; }}
                  onFocus={() => setSel(k.key)}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-grab whitespace-nowrap rounded-full border bg-white px-2.5 py-1 text-[11px] font-bold shadow ${sel === k.key ? 'border-brand ring-4 ring-brand/20' : 'border-ink/15'}`}
                  style={{ left: `${an.x}%`, top: `${an.y}%` }}
                  aria-label={`${k.label} node at ${an.x}%, ${an.y}%`}
                >
                  {k.label}
                </button>
                {k.target && (
                  <button
                    type="button"
                    onPointerDown={(e) => { e.preventDefault(); setSel(k.key); drag.current = { key: k.key, part: 'target' }; }}
                    className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-white bg-brand-deep shadow"
                    style={{ left: `${an.tx ?? 50}%`, top: `${an.ty ?? 50}%` }}
                    aria-label={`${k.label} connector target`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="space-y-3">
        <Select label="Selected node" value={sel} onChange={setSel} options={keys.map((k) => ({ value: k.key, label: k.label }))} />
        <div className="grid grid-cols-2 gap-2">
          <NumberInput label="Node X %" value={a.x} onChange={(v) => update(sel, { x: v })} min={-40} max={140} />
          <NumberInput label="Node Y %" value={a.y} onChange={(v) => update(sel, { y: v })} min={-40} max={140} />
          {keys.find((k) => k.key === sel)?.target && (
            <>
              <NumberInput label="Target X %" value={a.tx ?? 50} onChange={(v) => update(sel, { tx: v })} min={0} max={100} />
              <NumberInput label="Target Y %" value={a.ty ?? 50} onChange={(v) => update(sel, { ty: v })} min={0} max={100} />
            </>
          )}
        </div>
        <p className="text-xs text-ink-muted">Drag the labels and the dark target dots. Keep nodes beside the portrait so they never cover the face. Phone positions are set separately below.</p>
      </div>
    </div>
  );
}

const DEFAULT_MOBILE: Record<number, Anchor> = { 0: { x: 12, y: 40 }, 1: { x: 88, y: 40 }, 2: { x: 12, y: 67 }, 3: { x: 88, y: 67 } };

/** Phone layout: numbered buttons placed on the photograph itself (coordinates are % of the image). */
function MobileAnchorEditor({ portraitId, anchors, keys, onChange }: { portraitId: string | null; anchors: Record<string, Anchor>; keys: { key: string; label: string }[]; onChange: (a: Record<string, Anchor>) => void }) {
  const m = useMediaById(portraitId);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<string | null>(null);
  const [sel, setSel] = useState(keys[0]?.key);
  const get = (k: string, i: number) => anchors[k] ?? DEFAULT_MOBILE[i % 4];
  const update = (key: string, i: number, patch: Partial<Anchor>) => onChange({ ...anchors, [key]: { ...get(key, i), ...patch } });
  const move = (e: RPointerEvent) => {
    if (!drag.current || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const i = keys.findIndex((k) => k.key === drag.current);
    update(drag.current, i, { x: Math.round(Math.min(110, Math.max(-10, ((e.clientX - r.left) / r.width) * 100))), y: Math.round(Math.min(110, Math.max(-10, ((e.clientY - r.top) / r.height) * 100))) });
  };
  const si = Math.max(0, keys.findIndex((k) => k.key === sel));
  const a = sel ? get(sel, si) : { x: 50, y: 50 };
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="grid place-items-center rounded-2xl bg-brand-mint/40 p-6" onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerLeave={() => (drag.current = null)}>
        <p className="mb-2 text-xs font-semibold text-ink-muted">Phone preview (whole photo shown; the page crops it to the arch)</p>
        <div ref={box} className="relative w-[240px] touch-none select-none overflow-hidden rounded-2xl ring-1 ring-brand/20" style={{ aspectRatio: m ? `${m.width} / ${m.height}` : '4 / 5' }}>
          {m && <img src={bestUrl(m, 480)} alt="" draggable={false} className="h-full w-full object-cover" />}
          {keys.map((k, i) => {
            const an = get(k.key, i);
            return (
              <button
                key={k.key}
                type="button"
                onPointerDown={(e) => { e.preventDefault(); setSel(k.key); drag.current = k.key; }}
                onFocus={() => setSel(k.key)}
                className={`absolute grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 cursor-grab place-items-center rounded-full border-2 bg-white font-display text-sm font-extrabold text-brand-dark shadow ${sel === k.key ? 'border-brand ring-4 ring-brand/30' : 'border-brand/50'}`}
                style={{ left: `${an.x}%`, top: `${an.y}%` }}
                aria-label={`${k.label} phone button at ${an.x}%, ${an.y}%`}
              >
                {String(i + 1).padStart(2, '0')}
              </button>
            );
          })}
        </div>
      </div>
      <div className="space-y-3">
        <Select label="Selected node" value={sel} onChange={setSel} options={keys.map((k) => ({ value: k.key, label: k.label }))} />
        <div className="grid grid-cols-2 gap-2">
          <NumberInput label="X % of photo" value={a.x} onChange={(v) => sel && update(sel, si, { x: v })} min={-10} max={110} />
          <NumberInput label="Y % of photo" value={a.y} onChange={(v) => sel && update(sel, si, { y: v })} min={-10} max={110} />
        </div>
        <button type="button" className="a-btn" onClick={() => onChange({})}>Reset to default positions</button>
        <p className="text-xs text-ink-muted">Positions are tied to the photograph, so they stay correct on every phone size. Keep the buttons on the shoulders, arms or background, never over the face or eyes. The connector lines follow the targets set in the desktop layout.</p>
      </div>
    </div>
  );
}

export function VisionEditor({ section }: { section: 'page' | 'anchors' }) {
  const values = useQuery({ queryKey: ['admin', 'values'], queryFn: () => api<{ items: { slug: string; draft: { name: L } }[] }>('/admin/values') });
  const cand = useQuery({ queryKey: ['admin', 'content', 'candidate'], queryFn: () => api<any>('/admin/content/candidate') });
  return (
    <SingletonEditor
      key={section}
      k="vision"
      title={section === 'page' ? 'Vision page' : 'Value node positions'}
      subtitle={section === 'page' ? 'The centred portrait page at /vision.' : 'Position the four value nodes and the “Baro Zakiya” button relative to the portrait.'}
      previewPath="/vision"
      render={(get, set) =>
        section === 'page' ? (
          <>
            <Card title="Texts">
              <LInput label="Eyebrow" value={get('eyebrow')} onChange={(v) => set('eyebrow', v)} />
              <LInput label="Supporting line" value={get('supporting')} onChange={(v) => set('supporting', v)} />
              <div className="grid gap-4 md:grid-cols-2">
                <LInput label="“About” button" value={get('aboutLabel')} onChange={(v) => set('aboutLabel', v)} />
                <TextInput label="“About” link" value={get('aboutHref')} onChange={(v) => set('aboutHref', v)} />
                <LInput label="Video button" value={get('videoLabel')} onChange={(v) => set('videoLabel', v)} />
                <TextInput label="Video link" value={get('videoHref')} onChange={(v) => set('videoHref', v)} />
              </div>
              <LInput label="Secondary section title" value={get('secondaryTitle')} onChange={(v) => set('secondaryTitle', v)} />
              <LInput label="Closing line" value={get('closing')} onChange={(v) => set('closing', v)} />
            </Card>
            <Card title="Imagery">
              <MediaField label="Portrait override (optional)" value={get('portraitMediaId')} onChange={(v) => set('portraitMediaId', v)} hint="Leave empty to use the candidate's main portrait." />
              <Toggle label="Faint Z in the background" checked={get('background.showZ')} onChange={(v) => set('background.showZ', v)} />
              <Toggle label="Flowing contour lines" checked={get('background.showContours')} onChange={(v) => set('background.showContours', v)} />
            </Card>
          </>
        ) : (
          <>
          <Card title="Desktop and tablet">
            <AnchorEditor
              portraitId={get('portraitMediaId') || cand.data?.draft?.portraitMediaId || null}
              focalX={cand.data?.draft?.focalX ?? 50}
              focalY={cand.data?.draft?.focalY ?? 30}
              anchors={get('anchors') ?? {}}
              onChange={(a) => set('anchors', a)}
              keys={[...(values.data?.items ?? []).slice(0, 4).map((v) => ({ key: v.slug, label: v.draft.name.so || v.slug, target: true })), { key: 'about', label: 'Baro Zakiya', target: false }]}
            />
          </Card>
          <Card title="Phones (numbered buttons on the photo)">
            <MobileAnchorEditor
              portraitId={get('portraitMediaId') || cand.data?.draft?.portraitMediaId || null}
              anchors={get('mobileAnchors') ?? {}}
              onChange={(a) => set('mobileAnchors', a)}
              keys={(values.data?.items ?? []).slice(0, 4).map((v) => ({ key: v.slug, label: v.draft.name.so || v.slug }))}
            />
          </Card>
          </>
        )
      }
    />
  );
}
