import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Film, RefreshCw, Star, Trash2, Upload, X } from 'lucide-react';
import { api, ApiError, uploadWithProgress } from '../lib/api';
import { VideoPlayer, formatDuration } from '../components/VideoPlayer';
import type { L, VideoItem } from '../lib/types';
import { Badge, Card, Empty, LInput, PageHeader, Select, TextInput, Toggle, emptyL, fmtBytes, fmtDate, useConfirm, useToast } from './ui';
import { errorText } from './content';
import { MediaField } from './media';
import { useCan } from './session';

export interface AdminVideo extends VideoItem {
  categoryId: string | null;
  publishAt: string | null;
  order: number;
  originalName: string;
  sourceSize: number;
  processingProgress: number;
  processingError: string;
  customThumbnailMediaId: string | null;
  job: { status: string; step: string; progress: number; attempts: number; error: string } | null;
  createdAt: string;
  updatedAt: string;
}
interface Category {
  id: string;
  slug: string;
  name: L;
  visible: boolean;
  order: number;
  videoCount: number;
}

const statusTone = (s: string) => (s === 'ready' ? 'ok' : s === 'failed' ? 'error' : s === 'processing' ? 'info' : 'neutral') as any;
const publishTone = (s: string) => (s === 'published' ? 'ok' : s === 'scheduled' ? 'info' : s === 'archived' ? 'neutral' : 'warn') as any;

export function useCategories() {
  return useQuery({ queryKey: ['admin', 'video-categories'], queryFn: () => api<{ items: Category[] }>('/admin/video-categories') });
}

/* ---------------- upload queue ---------------- */
type QItem = { key: string; file: File; progress: number; state: 'queued' | 'uploading' | 'done' | 'error' | 'cancelled'; error?: string; videoId?: string; abort?: () => void };

function UploadQueue({ categoryId, onUploaded }: { categoryId: string; onUploaded: () => void }) {
  const [items, setItems] = useState<QItem[]>([]);
  const running = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const patch = (key: string, p: Partial<QItem>) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...p } : x)));

  // one upload at a time keeps phones and slow connections responsive
  useEffect(() => {
    if (running.current) return;
    const next = items.find((x) => x.state === 'queued');
    if (!next) return;
    running.current = true;
    const form = new FormData();
    form.append('file', next.file);
    if (categoryId) form.append('categoryId', categoryId);
    const up = uploadWithProgress<AdminVideo>('/admin/videos', form, (f) => patch(next.key, { progress: f }));
    patch(next.key, { state: 'uploading', abort: up.abort, progress: 0, error: undefined });
    up.promise
      .then((v) => {
        patch(next.key, { state: 'done', progress: 1, videoId: v.id });
        onUploaded();
      })
      .catch((e) => patch(next.key, e instanceof ApiError && e.status === -1 ? { state: 'cancelled' } : { state: 'error', error: e instanceof ApiError ? (e.status === 413 ? 'File is larger than the upload limit' : e.message) : 'Upload failed' }))
      .finally(() => {
        running.current = false;
        setItems((xs) => [...xs]); // trigger the next one
      });
  }, [items, categoryId, onUploaded]);

  const add = (files: FileList | null) => {
    if (!files) return;
    setItems((xs) => [...xs, ...Array.from(files).map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file, progress: 0, state: 'queued' as const }))]);
    if (input.current) input.current.value = '';
  };

  return (
    <Card title="Upload videos">
      <div
        className="rounded-xl border-2 border-dashed border-ink/15 p-5 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.files);
        }}
      >
        <input ref={input} id="video-files" type="file" multiple accept="video/*,.mkv,.ts,.3gp" className="sr-only" onChange={(e) => add(e.target.files)} />
        <label htmlFor="video-files" className="a-btn-primary cursor-pointer"><Upload className="h-4 w-4" aria-hidden /> Choose video files</label>
        <p className="mt-2 text-xs text-ink-muted">MP4, MOV, WebM, MKV, AVI, 3GP or MPEG-TS. Each file is analysed and converted to 360p–1080p (never upscaled) with a thumbnail. New videos start as drafts.</p>
      </div>
      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((it) => (
            <li key={it.key} className="rounded-xl border border-ink/10 p-3 text-sm">
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-semibold">{it.file.name}</span>
                <span className="text-xs text-ink-muted">{fmtBytes(it.file.size)}</span>
                {it.state === 'uploading' && <button type="button" className="a-btn-xs" onClick={() => it.abort?.()}>Cancel</button>}
                {(it.state === 'error' || it.state === 'cancelled') && <button type="button" className="a-btn-xs" onClick={() => patch(it.key, { state: 'queued' })}><RefreshCw className="inline h-3 w-3" /> Retry</button>}
                {it.state !== 'uploading' && <button type="button" className="a-btn-xs" aria-label={`Remove ${it.file.name} from the list`} onClick={() => setItems((xs) => xs.filter((x) => x.key !== it.key))}><X className="h-3 w-3" /></button>}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-label={`Upload ${it.file.name}`} aria-valuenow={Math.round(it.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div className={`h-full transition-[width] ${it.state === 'error' ? 'bg-red-600' : 'bg-brand'}`} style={{ width: `${it.progress * 100}%` }} />
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                {it.state === 'queued' && 'Waiting…'}
                {it.state === 'uploading' && `Uploading ${Math.round(it.progress * 100)}%`}
                {it.state === 'done' && <>Uploaded — processing on the server. <Link className="text-brand-deep underline" to={`/admin/videos/${it.videoId}`}>Edit details</Link></>}
                {it.state === 'cancelled' && 'Cancelled'}
                {it.state === 'error' && <span className="text-red-700">{it.error}</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Polls processing progress for videos that are not finished yet. */
function useProcessingPoll(videos: AdminVideo[] | undefined) {
  const qc = useQueryClient();
  const ids = (videos ?? []).filter((v) => v.status === 'processing' || v.status === 'uploading').map((v) => v.id);
  const key = ids.join(',');
  const q = useQuery({
    queryKey: ['admin', 'videos-status', key],
    queryFn: () => api<{ items: { id: string; status: string; progress: number; error: string }[] }>(`/admin/videos-status?ids=${key}`),
    enabled: ids.length > 0,
    refetchInterval: 2500,
  });
  useEffect(() => {
    if (q.data?.items.some((s) => s.status === 'ready' || s.status === 'failed')) void qc.invalidateQueries({ queryKey: ['admin', 'videos'] });
  }, [q.data, qc]);
  return new Map((q.data?.items ?? []).map((s) => [s.id, s]));
}

export function VideosPage() {
  const qc = useQueryClient();
  const can = useCan();
  const cats = useCategories();
  const [f, setF] = useState({ q: '', status: '', publishState: '', category: '', page: 1 });
  const [uploadCat, setUploadCat] = useState('');
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '' && v !== 1 || false).map(([k, v]) => [k, String(v)]));
  params.set('page', String(f.page));
  const list = useQuery({ queryKey: ['admin', 'videos', params.toString()], queryFn: () => api<{ items: AdminVideo[]; total: number; pages: number }>(`/admin/videos?${params}`) });
  const live = useProcessingPoll(list.data?.items);
  const catName = (id: string | null) => cats.data?.items.find((c) => c.id === id)?.name.so ?? '—';

  return (
    <>
      <PageHeader title="Videos" subtitle="Upload, process and publish the campaign's videos. Nothing is public until you publish it." />
      <div className="space-y-5">
        {can('media:write') && (
          <>
            <div className="max-w-xs">
              <Select label="Category for new uploads" value={uploadCat} onChange={setUploadCat} options={[{ value: '', label: '— none —' }, ...(cats.data?.items ?? []).map((c) => ({ value: c.id, label: c.name.so }))]} />
            </div>
            <UploadQueue categoryId={uploadCat} onUploaded={() => void qc.invalidateQueries({ queryKey: ['admin', 'videos'] })} />
          </>
        )}
        <Card title={`Library (${list.data?.total ?? 0})`}>
          <div className="flex flex-wrap gap-2">
            <input className="a-input max-w-xs" placeholder="Search title, slug or file name" aria-label="Search videos" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value, page: 1 })} />
            <select className="a-input w-40" aria-label="Processing status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value, page: 1 })}>
              <option value="">Any status</option><option value="processing">Processing</option><option value="ready">Ready</option><option value="failed">Failed</option>
            </select>
            <select className="a-input w-40" aria-label="Publish state" value={f.publishState} onChange={(e) => setF({ ...f, publishState: e.target.value, page: 1 })}>
              <option value="">Any visibility</option><option value="draft">Draft</option><option value="published">Published</option><option value="scheduled">Scheduled</option><option value="archived">Archived</option>
            </select>
            <select className="a-input w-44" aria-label="Category" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value, page: 1 })}>
              <option value="">Any category</option>
              {cats.data?.items.map((c) => <option key={c.id} value={c.id}>{c.name.so}</option>)}
            </select>
          </div>
          {list.data?.items.length ? (
            <div className="overflow-x-auto">
              <table className="a-table">
                <thead><tr><th /><th>Title</th><th>Processing</th><th>Visibility</th><th>Category</th><th>Length</th><th>Views</th></tr></thead>
                <tbody>
                  {list.data.items.map((v) => {
                    const s = live.get(v.id);
                    const status = s?.status ?? v.status;
                    const pct = s?.progress ?? v.processingProgress;
                    return (
                      <tr key={v.id}>
                        <td className="w-24">
                          {v.thumbnail ? <img src={v.thumbnail.src} alt="" className="aspect-video w-24 rounded-md object-cover" /> : <span className="grid aspect-video w-24 place-items-center rounded-md bg-ink/5"><Film className="h-4 w-4 text-ink-muted" /></span>}
                        </td>
                        <td>
                          <Link to={`/admin/videos/${v.id}`} className="font-semibold text-brand-deep hover:underline">{v.title.so || v.title.en || v.originalName}</Link>
                          {v.featured && <Star className="ml-1 inline h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-label="Featured" />}
                          <p className="text-xs text-ink-muted">/{v.slug} · {v.orientation} · {fmtDate(v.createdAt)}</p>
                        </td>
                        <td>
                          <Badge tone={statusTone(status)}>{status}</Badge>
                          {status === 'processing' && <div className="mt-1 h-1 w-24 overflow-hidden rounded bg-ink/10"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div>}
                          {status === 'failed' && <p className="mt-1 max-w-[200px] truncate text-xs text-red-700" title={v.processingError}>{v.processingError}</p>}
                        </td>
                        <td><Badge tone={publishTone(v.publishState)}>{v.publishState}</Badge></td>
                        <td>{catName(v.categoryId)}</td>
                        <td>{formatDuration(v.duration)}</td>
                        <td>{v.views}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>{list.isLoading ? 'Loading…' : 'No videos match.'}</Empty>
          )}
          {list.data && list.data.pages > 1 && (
            <div className="flex items-center gap-2">
              <button type="button" className="a-btn" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Previous</button>
              <span className="text-sm text-ink-muted">{f.page} / {list.data.pages}</span>
              <button type="button" className="a-btn" disabled={f.page >= list.data.pages} onClick={() => setF({ ...f, page: f.page + 1 })}>Next</button>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

/* ---------------- single video editor ---------------- */
export function VideoEditorPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const nav = useNavigate();
  const can = useCan();
  const cats = useCategories();
  const q = useQuery({
    queryKey: ['admin', 'video', id],
    queryFn: () => api<AdminVideo>(`/admin/videos/${id}`),
    refetchInterval: (query) => (query.state.data && ['processing', 'uploading'].includes(query.state.data.status) ? 2500 : false),
  });
  const v = q.data;
  const [form, setForm] = useState<any>(null);
  useEffect(() => {
    if (v && !form) setForm({ slug: v.slug, title: v.title, description: v.description ?? emptyL(), transcript: v.transcript ?? emptyL(), categoryId: v.categoryId ?? '', tags: (v.tags ?? []).join(', '), publishState: v.publishState, publishAt: v.publishAt ? v.publishAt.slice(0, 16) : '', featured: v.featured, customThumbnailMediaId: v.customThumbnailMediaId });
  }, [v, form]);

  const refresh = async (next?: AdminVideo) => {
    if (next) qc.setQueryData(['admin', 'video', id], next);
    await qc.invalidateQueries({ queryKey: ['admin', 'videos'] });
  };
  const save = async (extra: Record<string, unknown> = {}) => {
    try {
      const body = {
        slug: form.slug,
        title: form.title,
        description: form.description,
        transcript: form.transcript,
        categoryId: form.categoryId || null,
        tags: String(form.tags).split(',').map((s: string) => s.trim()).filter(Boolean),
        publishState: form.publishState,
        publishAt: form.publishAt ? new Date(form.publishAt).toISOString() : null,
        featured: form.featured,
        customThumbnailMediaId: form.customThumbnailMediaId ?? null,
        ...extra,
      };
      const next = await api<AdminVideo>(`/admin/videos/${id}`, { method: 'PATCH', body });
      setForm((f: any) => ({ ...f, ...extra, slug: next.slug }));
      await refresh(next);
      toast('ok', 'Video saved');
    } catch (e) {
      toast('error', errorText(e));
    }
  };
  const action = async (path: string, msg: string) => {
    try {
      const next = await api<AdminVideo>(`/admin/videos/${id}/${path}`, { body: {} });
      await refresh(next);
      toast('ok', msg);
    } catch (e) {
      toast('error', errorText(e));
    }
  };
  const upload = async (path: string, file: File, lang?: 'so' | 'en') => {
    const fd = new FormData();
    if (lang) fd.append('lang', lang);
    fd.append('file', file);
    try {
      const next = await uploadWithProgress<AdminVideo>(`/admin/videos/${id}/${path}`, fd, () => {}).promise;
      await refresh(next);
      toast('ok', path === 'replace' ? 'New file uploaded — processing again' : 'Uploaded');
    } catch (e) {
      toast('error', errorText(e));
    }
  };
  const del = async () => {
    if (!(await confirm({ title: 'Delete this video permanently?', body: 'The source file, all renditions, thumbnails and captions are removed. This cannot be undone.', confirm: 'Delete video', danger: true }))) return;
    try {
      await api(`/admin/videos/${id}`, { method: 'DELETE' });
      await qc.invalidateQueries({ queryKey: ['admin', 'videos'] });
      toast('ok', 'Video deleted');
      nav('/admin/videos');
    } catch (e) {
      toast('error', errorText(e));
    }
  };

  if (!v || !form) return <p className="text-sm text-ink-muted" role="status">{q.isError ? 'Video not found.' : 'Loading…'}</p>;
  const busy = ['processing', 'uploading'].includes(v.status);
  const w = can('media:write');
  return (
    <>
      <PageHeader
        title={v.title.so || v.title.en || v.originalName}
        subtitle={<>{v.originalName} · {fmtBytes(v.sourceSize)} · uploaded {fmtDate(v.createdAt)}</>}
        actions={w && <button type="button" className="a-btn text-red-700" onClick={del}><Trash2 className="h-4 w-4" aria-hidden /> Delete</button>}
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <fieldset disabled={!w} className="min-w-0 space-y-5">
          <Card title="Details">
            <LInput label="Title" value={form.title} onChange={(x) => setForm({ ...form, title: x })} />
            <LInput label="Description" multiline rows={4} value={form.description} onChange={(x) => setForm({ ...form, description: x })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput label="URL slug" value={form.slug} onChange={(x) => setForm({ ...form, slug: x })} />
              <Select label="Category" value={form.categoryId} onChange={(x) => setForm({ ...form, categoryId: x })} options={[{ value: '', label: '— none —' }, ...(cats.data?.items ?? []).map((c) => ({ value: c.id, label: c.name.so }))]} />
            </div>
            <TextInput label="Tags (comma separated)" value={form.tags} onChange={(x) => setForm({ ...form, tags: x })} />
            <LInput label="Transcript" multiline rows={6} value={form.transcript} onChange={(x) => setForm({ ...form, transcript: x })} hint="Helps accessibility and search. Shown under the player." />
          </Card>
          <Card title="Publishing">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Visibility" value={form.publishState} onChange={(x) => setForm({ ...form, publishState: x })} options={[{ value: 'draft', label: 'Draft (private)' }, { value: 'published', label: 'Published' }, { value: 'scheduled', label: 'Scheduled' }, { value: 'archived', label: 'Archived (hidden)' }]} />
              <TextInput label="Publish at (scheduled)" type="datetime-local" value={form.publishAt} onChange={(x) => setForm({ ...form, publishAt: x })} />
            </div>
            <Toggle label="Featured video (only one at a time)" checked={form.featured} onChange={(x) => setForm({ ...form, featured: x })} />
            <MediaField label="Custom thumbnail (optional)" value={form.customThumbnailMediaId} onChange={(x) => setForm({ ...form, customThumbnailMediaId: x })} hint="Otherwise a frame from the video is used." />
            {form.publishState === 'published' && v.status !== 'ready' && <p className="text-xs text-amber-800">The video can be published once processing has finished.</p>}
            <button type="button" className="a-btn-primary" onClick={() => save()}>Save</button>
          </Card>
          <Card title="Captions (WebVTT)">
            {v.captions.length ? (
              <ul className="space-y-1 text-sm">
                {v.captions.map((c) => (
                  <li key={c.lang} className="flex items-center gap-2">
                    <Badge tone="info">{c.lang}</Badge> {c.label}
                    {w && <button type="button" className="a-btn-xs ml-auto" onClick={async () => { await api(`/admin/videos/${id}/captions/${c.lang}`, { method: 'DELETE' }); await q.refetch(); }}>Remove</button>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-muted">No captions.</p>}
            {w && (
              <div className="flex flex-wrap gap-2">
                {(['so', 'en'] as const).map((lang) => (
                  <label key={lang} className="a-btn cursor-pointer">
                    {lang === 'so' ? 'Add Somali .vtt' : 'Add English .vtt'}
                    <input type="file" accept=".vtt,text/vtt" className="sr-only" onChange={(e) => e.target.files?.[0] && upload('captions', e.target.files[0], lang)} />
                  </label>
                ))}
              </div>
            )}
          </Card>
        </fieldset>
        <div className="space-y-5">
          <Card title="Processing">
            <div className="flex items-center gap-2"><Badge tone={statusTone(v.status)}>{v.status}</Badge>{v.job && <span className="text-xs text-ink-muted">step: {v.job.step || '—'} · attempt {v.job.attempts}</span>}</div>
            {busy && <div className="h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-label="Processing" aria-valuenow={v.processingProgress} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-brand transition-[width]" style={{ width: `${v.processingProgress}%` }} /></div>}
            {v.status === 'failed' && <p className="rounded-lg bg-red-50 p-2 text-xs text-red-800">{v.processingError || 'Processing failed'}</p>}
            {v.status === 'ready' && (
              <dl className="grid grid-cols-2 gap-1 text-xs text-ink-muted">
                <dt>Duration</dt><dd>{formatDuration(v.duration)}</dd>
                <dt>Source</dt><dd>{v.width}×{v.height} ({v.aspectRatio})</dd>
                <dt>Renditions</dt><dd>{v.sources.map((s) => s.label).join(', ')}</dd>
                <dt>HLS</dt><dd>{v.hls ? 'yes' : 'no'}</dd>
              </dl>
            )}
            {w && (
              <div className="flex flex-wrap gap-2">
                {busy && <button type="button" className="a-btn" onClick={() => action('cancel', 'Processing cancelled')}>Cancel processing</button>}
                {v.status === 'failed' && <button type="button" className="a-btn" onClick={() => action('retry', 'Processing restarted')}><RefreshCw className="h-4 w-4" aria-hidden /> Retry</button>}
                <label className="a-btn cursor-pointer">Replace file<input type="file" accept="video/*,.mkv,.ts,.3gp" className="sr-only" onChange={(e) => e.target.files?.[0] && upload('replace', e.target.files[0])} /></label>
              </div>
            )}
          </Card>
          {v.status === 'ready' && v.sources.length > 0 && (
            <Card title="Preview">
              <VideoPlayer video={v} />
              <a className="text-xs text-brand-deep underline" href={`/videos/${v.slug}?preview=1`} target="_blank" rel="noreferrer">Open the public page in preview mode</a>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

/* ---------------- categories ---------------- */
export function CategoriesPage() {
  const q = useCategories();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const can = useCan();
  const [name, setName] = useState<L>(emptyL());
  const items = q.data?.items ?? [];
  const reload = () => qc.invalidateQueries({ queryKey: ['admin', 'video-categories'] });
  const run = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn();
      await reload();
      toast('ok', msg);
    } catch (e) {
      toast('error', errorText(e));
    }
  };
  const move = (i: number, d: number) => {
    const ids = items.map((c) => c.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    void run(() => api('/admin/video-categories/reorder', { body: { ids } }), 'Order saved');
  };
  return (
    <>
      <PageHeader title="Video categories" subtitle="Category chips on the CODKA ZAKIYA page. Changes apply immediately." />
      <Card>
        {items.length ? (
          <ul className="space-y-2">
            {items.map((c, i) => (
              <CategoryRow key={c.id} c={c} disabled={!can('media:write')} onSave={(body) => run(() => api(`/admin/video-categories/${c.id}`, { method: 'PUT', body }), 'Category saved')} onUp={() => move(i, -1)} onDown={() => move(i, 1)} first={i === 0} last={i === items.length - 1}
                onDelete={async () => {
                  if (await confirm({ title: `Delete “${c.name.so}”?`, body: c.videoCount ? `${c.videoCount} video(s) will become uncategorised.` : undefined, confirm: 'Delete', danger: true })) void run(() => api(`/admin/video-categories/${c.id}`, { method: 'DELETE' }), 'Category deleted');
                }}
              />
            ))}
          </ul>
        ) : <Empty>No categories.</Empty>}
        {can('media:write') && (
          <div className="space-y-2 border-t border-ink/10 pt-4">
            <LInput label="New category" value={name} onChange={setName} />
            <button type="button" className="a-btn" disabled={!name.so && !name.en} onClick={() => run(async () => { await api('/admin/video-categories', { body: { name } }); setName(emptyL()); }, 'Category created')}>Add category</button>
          </div>
        )}
      </Card>
    </>
  );
}

function CategoryRow({ c, onSave, onDelete, onUp, onDown, first, last, disabled }: { c: Category; onSave: (b: any) => void; onDelete: () => void; onUp: () => void; onDown: () => void; first: boolean; last: boolean; disabled: boolean }) {
  const [name, setName] = useState(c.name);
  const [visible, setVisible] = useState(c.visible);
  return (
    <li className="rounded-xl border border-ink/10 p-3">
      <fieldset disabled={disabled} className="space-y-2">
        <LInput label={`/${c.slug} · ${c.videoCount} video(s)`} value={name} onChange={setName} />
        <div className="flex flex-wrap items-center gap-2">
          <Toggle label="Visible" checked={visible} onChange={setVisible} />
          <span className="ml-auto flex gap-1">
            <button type="button" className="a-btn-xs" onClick={onUp} disabled={first} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
            <button type="button" className="a-btn-xs" onClick={onDown} disabled={last} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
            <button type="button" className="a-btn-xs" onClick={() => onSave({ name, visible })}>Save</button>
            <button type="button" className="a-btn-xs text-red-700" onClick={onDelete}>Delete</button>
          </span>
        </div>
      </fieldset>
    </li>
  );
}
