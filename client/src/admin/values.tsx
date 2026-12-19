import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, CheckCircle2, Eye, ExternalLink, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { Icon } from '../components/Icon';
import type { L } from '../lib/types';
import { Badge, Card, Empty, LInput, ListEditor, NumberInput, PageHeader, Select, TextInput, Toggle, emptyL, fmtDate, useConfirm, useToast } from './ui';
import { MediaField } from './media';
import { DraftBar, EditorLayout, PreviewPane, RevisionsPanel, errorText, useEntity } from './content';
import { useCan } from './session';

const ICONS = ['users', 'handshake', 'trending-up', 'sprout', 'compass', 'star', 'scale', 'shield', 'heart', 'book-open', 'lightbulb', 'graduation-cap'];
const ILLUSTRATIONS = [
  { value: 'community', label: 'Community (people → connected circle)' },
  { value: 'growth', label: 'Growth (book → steps)' },
  { value: 'compass', label: 'Compass (needle → guiding star)' },
  { value: 'balance', label: 'Balance (scale finds equilibrium)' },
];

interface ValueRow {
  id: string;
  slug: string;
  order: number;
  draft: any;
  published: any;
  publishedAt: string | null;
  version: number;
  hasUnpublishedChanges: boolean;
}
type ValuesResp = { items: ValueRow[]; stageTitles: Record<string, L>; filmDefaults?: Record<string, { key: string; duration: number; caption: L }[]> };

export function useValues() {
  return useQuery({ queryKey: ['admin', 'values'], queryFn: () => api<ValuesResp>('/admin/values') });
}

export function ValuesListPage() {
  const q = useValues();
  const qc = useQueryClient();
  const toast = useToast();
  const can = useCan();
  const nav = useNavigate();
  const [name, setName] = useState('');
  const items = q.data?.items ?? [];

  const reorder = async (i: number, d: number) => {
    const ids = items.map((v) => v.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    try {
      await api('/admin/values/reorder', { body: { ids } });
      await qc.invalidateQueries({ queryKey: ['admin', 'values'] });
      toast('ok', 'Order saved (applies immediately)');
    } catch (e) {
      toast('error', errorText(e));
    }
  };
  const create = async () => {
    try {
      const v = await api<ValueRow>('/admin/values', { body: { name: { so: name, en: '' } } });
      await qc.invalidateQueries({ queryKey: ['admin', 'values'] });
      nav(`/admin/values/${v.id}`);
    } catch (e) {
      toast('error', errorText(e));
    }
  };

  return (
    <>
      <PageHeader title="Values & chapters" subtitle="The four campaign values (MIDNIMO, HORUMAR, HOGGAAN, CADAALAD), each with a five-stage chapter journey and proposed initiatives. The first four appear as nodes around the portrait." />
      <Card>
        {items.length ? (
          <table className="a-table">
            <thead>
              <tr><th>#</th><th>Value</th><th>Status</th><th>Stages</th><th>Initiatives</th><th className="text-right">Actions</th></tr>
            </thead>
            <tbody>
              {items.map((v, i) => {
                const d = v.draft;
                const pending = (d.initiatives ?? []).filter((x: any) => x.status !== 'approved').length;
                return (
                  <tr key={v.id}>
                    <td className="text-ink-muted">{i + 1}</td>
                    <td>
                      <Link to={`/admin/values/${v.id}`} className="flex items-center gap-2 font-semibold text-brand-deep hover:underline">
                        <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-mint text-brand-ink"><Icon name={d.icon} className="h-4 w-4" /></span>
                        {d.name?.so} <span className="font-normal text-ink-muted">/{v.slug}</span>
                      </Link>
                    </td>
                    <td className="space-x-1">
                      {!v.published ? <Badge tone="warn">Never published</Badge> : v.hasUnpublishedChanges ? <Badge tone="info">Unpublished edits</Badge> : <Badge tone="ok">Live</Badge>}
                      {d.visible === false && <Badge>Hidden</Badge>}
                    </td>
                    <td>{(d.stages ?? []).length}</td>
                    <td>{(d.initiatives ?? []).length}{pending ? <span className="ml-1 text-xs text-amber-700">({pending} draft)</span> : null}</td>
                    <td className="whitespace-nowrap text-right">
                      {can('content:write') && (
                        <>
                          <button type="button" className="a-btn-xs" onClick={() => reorder(i, -1)} disabled={i === 0} aria-label={`Move ${d.name?.so} up`}><ArrowUp className="h-3.5 w-3.5" /></button>{' '}
                          <button type="button" className="a-btn-xs" onClick={() => reorder(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${d.name?.so} down`}><ArrowDown className="h-3.5 w-3.5" /></button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <Empty>{q.isLoading ? 'Loading…' : 'No values yet.'}</Empty>
        )}
        {can('content:write') && (
          <div className="flex flex-wrap items-end gap-2 border-t border-ink/10 pt-4">
            <div className="w-64"><TextInput label="New value name (Somali)" value={name} onChange={setName} /></div>
            <button type="button" className="a-btn" disabled={!name.trim()} onClick={create}><Plus className="h-4 w-4" aria-hidden /> Create (hidden draft)</button>
          </div>
        )}
      </Card>
    </>
  );
}

/** All initiatives across values, so drafts awaiting approval are easy to find. */
/** Overview of the four mini films; each is edited inside its value (section “Animated story”). */
export function StoriesPage() {
  const q = useValues();
  const defaults = q.data?.filmDefaults ?? {};
  return (
    <>
      <PageHeader title="Animated stories" subtitle="Each value has an automatic 2D mini film. Artwork and motion are built into the site; here you edit captions, scene length and order, visibility, autoplay and an optional approved voiceover." />
      {!q.data ? (
        <p className="text-sm text-ink-muted" role="status">Loading…</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {q.data.items.map((v) => {
            const film = v.draft?.film ?? {};
            const custom = (film.scenes?.length ?? 0) > 0;
            const scenes: { duration: number; visible?: boolean }[] = custom ? film.scenes : defaults[v.slug] ?? [];
            const total = scenes.filter((s) => s.visible !== false).reduce((a, s) => a + s.duration, 0);
            const voice = [film.voiceover?.soMediaId && 'SO', film.voiceover?.enMediaId && 'EN'].filter(Boolean).join(' + ');
            return (
              <li key={v.id}>
                <Card>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-lg font-extrabold text-brand-dark">{v.draft?.name?.so || v.slug}</p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {scenes.length} scenes · ≈ {total.toFixed(0)} s · {custom ? 'edited captions' : 'default captions'} · autoplay {film.autoplay === false ? 'off' : 'on'} · voiceover {voice || 'none'}
                      </p>
                    </div>
                    {v.hasUnpublishedChanges ? <Badge tone="warn">Draft changes</Badge> : <Badge tone="ok">Published</Badge>}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Link className="a-btn" to={`/admin/values/${v.id}#film`}>Edit story</Link>
                    <a className="a-btn" href={`/vision/${v.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" aria-hidden /> Open page</a>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function InitiativesPage() {
  const q = useValues();
  const rows = (q.data?.items ?? []).flatMap((v) => (v.draft.initiatives ?? []).map((it: any, i: number) => ({ v, it, i })));
  return (
    <>
      <PageHeader title="Initiatives" subtitle="Proposed initiatives stay drafts until an editor approves them. Only approved initiatives (in a published value) are shown to visitors." />
      <Card>
        {rows.length ? (
          <table className="a-table">
            <thead><tr><th>Value</th><th>Initiative</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map(({ v, it, i }) => (
                <tr key={`${v.id}-${i}`}>
                  <td className="whitespace-nowrap font-semibold">{v.draft.name.so}</td>
                  <td><span className="font-semibold">{it.title.so || it.title.en || '(untitled)'}</span><p className="line-clamp-2 text-xs text-ink-muted">{it.body.so}</p></td>
                  <td>{it.status === 'approved' ? <Badge tone="ok">Approved</Badge> : <Badge tone="warn">Draft</Badge>}</td>
                  <td><Link className="a-btn-xs" to={`/admin/values/${v.id}#initiatives`}>Edit</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>No initiatives yet.</Empty>
        )}
      </Card>
    </>
  );
}

type FilmScene = { key: string; duration: number; caption: L; visible?: boolean };
type Film = { autoplay?: boolean; scenes?: FilmScene[]; voiceover?: { soMediaId?: string | null; enMediaId?: string | null } };
const SCENE_LABEL: Record<string, string> = { s1: 'Scene 1', s2: 'Scene 2', s3: 'Scene 3', s4: 'Scene 4', s5: 'Scene 5', finale: 'Closing title' };
const PRESETS = [
  { id: 'short', label: 'Short (×0.8)', k: 0.8 },
  { id: 'standard', label: 'Standard (defaults)', k: 1 },
  { id: 'calm', label: 'Calm (×1.2)', k: 1.2 },
];

/** CMS for the value's automatic mini film: captions, durations, order, visibility, voiceover. Visuals are code; only data is stored. */
function FilmEditor({ film, defaults, onChange, onPreview }: { film: Film | undefined; defaults: FilmScene[]; onChange: (f: Film) => void; onPreview: (hash: string) => void }) {
  const f: Film = film ?? {};
  const custom = (f.scenes?.length ?? 0) > 0;
  const scenes: FilmScene[] = custom ? f.scenes! : defaults.map((s) => ({ ...s, visible: true }));
  const setScenes = (next: FilmScene[]) => onChange({ ...f, scenes: next });
  const patch = (i: number, p: Partial<FilmScene>) => setScenes(scenes.map((s, k) => (k === i ? { ...s, ...p } : s)));
  const moveScene = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= scenes.length) return;
    const next = [...scenes];
    [next[i], next[j]] = [next[j], next[i]];
    setScenes(next);
  };
  const total = scenes.filter((s) => s.visible !== false).reduce((a, s) => a + s.duration, 0);
  const clampD = (v: number) => Math.min(20, Math.max(2, Math.round(v * 2) / 2));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Toggle label="Play automatically when the page opens" checked={f.autoplay !== false} onChange={(v) => onChange({ ...f, autoplay: v })} hint="Never for visitors who prefer reduced motion; they get still frames and a Play button." />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-ink-muted">Pace preset:</span>
        {PRESETS.map((p) => (
          <button key={p.id} type="button" className="a-btn-xs" onClick={() => setScenes((custom ? scenes : defaults).map((s, i) => ({ ...scenes[i], duration: clampD((defaults.find((d) => d.key === s.key)?.duration ?? s.duration) * p.k) })))}>
            {p.label}
          </button>
        ))}
        <span className="ml-auto font-semibold text-ink-muted">Total ≈ {total.toFixed(1)} s</span>
      </div>
      {!custom && <p className="rounded-lg bg-brand-mint/60 px-3 py-2 text-xs text-brand-deep">Using the built-in scenes and captions. Any change below saves a copy you can edit; “Reset to defaults” goes back.</p>}
      <ol className="space-y-3">
        {scenes.map((s, i) => (
          <li key={s.key} className={`rounded-xl border p-3 ${s.visible === false ? 'border-dashed border-ink/20 opacity-70' : 'border-ink/10'}`}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-bold text-brand-deep">{String(i + 1).padStart(2, '0')} · {SCENE_LABEL[s.key] ?? s.key}</span>
              <span className="ml-auto flex items-center gap-1">
                <button type="button" className="a-btn-xs" onClick={() => moveScene(i, -1)} disabled={i === 0} aria-label={`Move ${SCENE_LABEL[s.key]} earlier`}><ArrowUp className="h-3.5 w-3.5" aria-hidden /></button>
                <button type="button" className="a-btn-xs" onClick={() => moveScene(i, 1)} disabled={i === scenes.length - 1} aria-label={`Move ${SCENE_LABEL[s.key]} later`}><ArrowDown className="h-3.5 w-3.5" aria-hidden /></button>
                {/^s\d$/.test(s.key) && <button type="button" className="a-btn-xs" onClick={() => onPreview(`#stage-${s.key.slice(1)}`)}><Eye className="inline h-3.5 w-3.5" aria-hidden /> Preview</button>}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
              {s.key === 'finale' ? <p className="text-xs text-ink-muted">Closing title card (value number and name). No caption.</p> : <LInput label="Caption" multiline rows={2} value={s.caption} onChange={(v) => patch(i, { caption: v })} />}
              <div className="space-y-2">
                <NumberInput label="Seconds" value={s.duration} min={2} max={20} step={0.5} onChange={(v) => patch(i, { duration: clampD(v) })} />
                <Toggle label="Visible" checked={s.visible !== false} onChange={(v) => patch(i, { visible: v })} />
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="a-btn" onClick={() => onPreview('#stage-1')}><Eye className="h-4 w-4" aria-hidden /> Preview the whole film</button>
        <button type="button" className="a-btn" onClick={() => onChange({ ...f, scenes: [] })} disabled={!custom}><RotateCcw className="h-4 w-4" aria-hidden /> Reset scenes to defaults</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <MediaField kind="audio" label="Somali voiceover (optional)" value={f.voiceover?.soMediaId} onChange={(v) => onChange({ ...f, voiceover: { ...f.voiceover, soMediaId: v } })} hint="Only an approved recording. The film keeps time with it; visuals play even when browsers block sound." />
        <MediaField kind="audio" label="English voiceover (optional)" value={f.voiceover?.enMediaId} onChange={(v) => onChange({ ...f, voiceover: { ...f.voiceover, enMediaId: v } })} />
      </div>
      <p className="text-xs text-ink-muted">Captions are translations of the campaign’s Somali text; English versions were drafted and should be reviewed. Preview shows still frames (reduced motion) — press Play inside the preview to watch.</p>
    </div>
  );
}

export function ValueEditorPage() {
  const { id = '' } = useParams();
  const can = useCan();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const nav = useNavigate();
  const valuesQ = useValues();
  const titles = valuesQ.data?.stageTitles ?? {};
  const [previewHash, setPreviewHash] = useState('');
  const e = useEntity<any>(`/admin/values/${id}`, ['admin', 'value', id]);
  const [preview, setPreview] = useState(false);
  const [history, setHistory] = useState(false);
  const [slug, setSlug] = useState<string | null>(null);
  const d = e.local;
  const set = (patch: Record<string, unknown>) => e.setLocal((x: any) => ({ ...x, ...patch }));
  const curSlug = slug ?? e.state?.slug ?? '';

  const del = async () => {
    if (!(await confirm({ title: `Delete ${d?.name?.so}?`, body: 'The value, its five stages and initiatives are removed from the site. Published revisions are kept in the revision history.', confirm: 'Delete value', danger: true }))) return;
    try {
      await api(`/admin/values/${id}`, { method: 'DELETE' });
      await qc.invalidateQueries({ queryKey: ['admin', 'values'] });
      toast('ok', 'Value deleted');
      nav('/admin/values');
    } catch (err) {
      toast('error', errorText(err));
    }
  };

  return (
    <>
      <PageHeader
        title={d ? `${d.name?.so || 'Value'} — chapter journey` : 'Value'}
        subtitle={<>Public URL: <a className="text-brand-deep underline" href={`/vision/${curSlug}`} target="_blank" rel="noreferrer">/vision/{curSlug} <ExternalLink className="inline h-3 w-3" /></a></>}
        actions={can('content:publish') && <button type="button" className="a-btn text-red-700" onClick={del}><Trash2 className="h-4 w-4" aria-hidden /> Delete</button>}
      />
      {!d ? (
        <p className="text-sm text-ink-muted" role="status">Loading…</p>
      ) : (
        <EditorLayout
          bar={
            <DraftBar
              e={{ ...e, save: () => e.save(slug && slug !== e.state?.slug ? { slug } : {}) }}
              canWrite={can('content:write')}
              canPublish={can('content:publish')}
              onPreview={() => setPreview((p) => !p)}
              previewOn={preview}
              onHistory={() => setHistory(true)}
            />
          }
          preview={preview ? <PreviewPane path={`/vision/${curSlug}${previewHash}`} /> : undefined}
        >
          <fieldset disabled={!can('content:write')} className="space-y-5">
            <Card title="Value">
              <LInput label="Name" value={d.name} onChange={(v) => set({ name: v })} />
              <LInput label="Main message" value={d.mainMessage} onChange={(v) => set({ mainMessage: v })} />
              <LInput label="Core idea (shown on hover and in cards)" multiline rows={2} value={d.core} onChange={(v) => set({ core: v })} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Select label="Icon" value={d.icon} onChange={(v) => set({ icon: v })} options={ICONS.map((x) => ({ value: x, label: x }))} />
                <Select label="Illustration" value={d.illustration} onChange={(v) => set({ illustration: v })} options={ILLUSTRATIONS} />
                <TextInput label="URL slug" value={curSlug} onChange={(v) => setSlug(v.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} hint="Changing it breaks shared links." />
              </div>
              <Toggle label="Visible on the website" checked={d.visible !== false} onChange={(v) => set({ visible: v })} />
            </Card>

            <Card title="Five-stage journey">
              <ol className="space-y-3">
                {(d.stages ?? []).map((st: any, i: number) => (
                  <li key={st.key} className="rounded-xl border border-ink/10 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-brand-deep">{String(i + 1).padStart(2, '0')} · {(st.title?.so || titles[st.key]?.so || st.key).toUpperCase()}</span>
                      <Toggle label="Visible" checked={st.visible !== false} onChange={(v) => set({ stages: d.stages.map((x: any, k: number) => (k === i ? { ...x, visible: v } : x)) })} />
                    </div>
                    <div className="space-y-2">
                      <LInput label="Stage label (optional override)" value={st.title ?? emptyL()} onChange={(v) => set({ stages: d.stages.map((x: any, k: number) => (k === i ? { ...x, title: v } : x)) })} hint={`Default: ${titles[st.key]?.so ?? st.key}`} />
                      <LInput label="Heading" value={st.heading} onChange={(v) => set({ stages: d.stages.map((x: any, k: number) => (k === i ? { ...x, heading: v } : x)) })} />
                      <LInput label="Text" multiline rows={4} value={st.body} onChange={(v) => set({ stages: d.stages.map((x: any, k: number) => (k === i ? { ...x, body: v } : x)) })} />
                    </div>
                  </li>
                ))}
              </ol>
            </Card>

            <Card title={<span id="film">Animated story (mini film)</span>}>
              <FilmEditor
                film={d.film}
                defaults={(valuesQ.data?.filmDefaults?.[e.state?.slug ?? curSlug] ?? valuesQ.data?.filmDefaults?.[{ community: 'midnimo', growth: 'horumar', compass: 'hoggaan', balance: 'cadaalad' }[d.illustration as string] ?? 'midnimo'] ?? []) as FilmScene[]}
                onChange={(film) => set({ film })}
                onPreview={(h) => {
                  setPreviewHash(h);
                  setPreview(true);
                }}
              />
            </Card>

            <Card title={<span id="initiatives">Proposed initiatives</span>}>
              <p className="text-xs text-ink-muted">New initiatives are drafts. They appear publicly only after approval <em>and</em> publishing the value. Do not add commitments the candidate has not approved.</p>
              <ListEditor<any>
                label="Initiatives"
                items={d.initiatives ?? []}
                onChange={(v) => set({ initiatives: v })}
                make={() => ({ title: emptyL(), body: emptyL(), status: 'draft' })}
                max={30}
                addLabel="Add initiative"
                render={(it, s) => (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      {it.status === 'approved' ? <Badge tone="ok">Approved</Badge> : <Badge tone="warn">Draft — not public</Badge>}
                      {can('content:publish') &&
                        (it.status === 'approved' ? (
                          <button type="button" className="a-btn-xs" onClick={() => s({ ...it, status: 'draft' })}>Move back to draft</button>
                        ) : (
                          <button type="button" className="a-btn-xs text-brand-deep" onClick={() => s({ ...it, status: 'approved' })}><CheckCircle2 className="inline h-3.5 w-3.5" /> Approve</button>
                        ))}
                    </div>
                    <LInput label="Title" value={it.title} onChange={(v) => s({ ...it, title: v })} />
                    <LInput label="Description" multiline rows={3} value={it.body} onChange={(v) => s({ ...it, body: v })} />
                  </div>
                )}
              />
            </Card>
            <p className="text-xs text-ink-muted">Last published {fmtDate(e.state?.publishedAt)}</p>
          </fieldset>
        </EditorLayout>
      )}
      <RevisionsPanel open={history} onClose={() => setHistory(false)} entityType="value" entityId={id} onRestored={() => void e.reload()} />
    </>
  );
}
