import { useRef, useState, type PointerEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, ImagePlus, Search, Trash2, Upload, X, Music } from 'lucide-react';
import { api, ApiError, uploadWithProgress } from '../lib/api';
import { bestUrl } from '../components/Picture';
import type { L, Media } from '../lib/types';
import { Badge, Card, Empty, LInput, PageHeader, fmtBytes, useConfirm, useToast } from './ui';
import { useCan } from './session';

interface MediaList {
  items: Media[];
  total: number;
  pages: number;
}

export function useMediaList(kind?: 'image' | 'document' | 'audio', q = '', page = 1) {
  return useQuery({ queryKey: ['admin', 'media', kind, q, page], queryFn: () => api<MediaList>(`/admin/media?${new URLSearchParams({ ...(kind ? { kind } : {}), ...(q ? { q } : {}), page: String(page) })}`) });
}

export function useMediaById(id: string | null | undefined) {
  const q = useQuery({ queryKey: ['admin', 'media', 'one', id], queryFn: () => api<Media>(`/admin/media/${id}`), enabled: !!id, staleTime: 60_000, retry: false });
  return id ? q.data ?? null : null;
}

/** Upload images/PDFs with progress. Resolves with the created media. */
export function Uploader({ onDone, accept = 'image/jpeg,image/png,image/webp,image/gif,image/avif,application/pdf,audio/mpeg,audio/aac,audio/mp4,audio/x-m4a,audio/wav,audio/x-wav,audio/ogg', compact }: { onDone?: (m: Media[]) => void; accept?: string; compact?: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const abortRef = useRef<() => void>(() => {});
  const [drag, setDrag] = useState(false);

  const send = async (files: FileList | File[]) => {
    const list = Array.from(files).slice(0, 20);
    if (!list.length) return;
    const form = new FormData();
    list.forEach((f) => form.append('files', f));
    const up = uploadWithProgress<{ items: Media[]; errors: { name: string; error: string }[] }>('/admin/media', form, setProgress);
    abortRef.current = up.abort;
    setProgress(0);
    try {
      const res = await up.promise;
      res.errors?.forEach((e) => toast('error', `${e.name}: ${e.error}`));
      if (res.items.length) toast('ok', `Uploaded ${res.items.length} file${res.items.length > 1 ? 's' : ''}`);
      await qc.invalidateQueries({ queryKey: ['admin', 'media'] });
      onDone?.(res.items);
    } catch (e) {
      if (e instanceof ApiError && e.status === -1) toast('error', 'Upload cancelled');
      else toast('error', e instanceof ApiError ? e.message : 'Upload failed');
    } finally {
      setProgress(null);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        void send(e.dataTransfer.files);
      }}
      className={`rounded-xl border-2 border-dashed ${drag ? 'border-brand bg-brand-mint' : 'border-ink/15'} ${compact ? 'p-3' : 'p-6'} text-center`}
    >
      <input ref={input} type="file" multiple accept={accept} className="sr-only" id="media-upload" onChange={(e) => e.target.files && send(e.target.files)} />
      {progress === null ? (
        <label htmlFor="media-upload" className="a-btn cursor-pointer">
          <Upload className="h-4 w-4" aria-hidden /> Upload images or PDF
        </label>
      ) : (
        <div className="mx-auto max-w-sm">
          <div className="h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
            <div className="h-full bg-brand transition-[width]" style={{ width: `${progress * 100}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-ink-muted">
            <span>{progress < 1 ? `Uploading ${Math.round(progress * 100)}%` : 'Processing images…'}</span>
            {progress < 1 && <button type="button" className="a-btn-xs" onClick={() => abortRef.current()}>Cancel</button>}
          </div>
        </div>
      )}
      {!compact && <p className="mt-2 text-xs text-ink-muted">JPEG, PNG, WebP, GIF, AVIF, PDF or audio (MP3, AAC/M4A, WAV, OGG). Files are checked by content, resized and converted to WebP/AVIF.</p>}
    </div>
  );
}

const AUDIO_ACCEPT = 'audio/mpeg,audio/mp3,audio/aac,audio/mp4,audio/x-m4a,audio/wav,audio/x-wav,audio/ogg';

function Thumb({ m, className = '' }: { m: Media; className?: string }) {
  if (m.kind === 'document') return <span className={`grid place-items-center bg-ink/5 ${className}`}><FileText className="h-8 w-8 text-ink-muted" aria-hidden /></span>;
  if (m.kind === 'audio') return <span className={`grid place-items-center bg-brand-mint ${className}`}><Music className="h-8 w-8 text-brand-ink" aria-hidden /></span>;
  return <img src={bestUrl(m, 320)} alt={m.alt?.so || m.name} loading="lazy" className={`object-cover ${className}`} style={{ objectPosition: `${m.focalX}% ${m.focalY}%` }} />;
}

/** Modal picker for choosing an existing media asset (or uploading a new one). */
export function MediaPicker({ open, onClose, onPick, kind = 'image' }: { open: boolean; onClose: () => void; onPick: (m: Media) => void; kind?: 'image' | 'document' | 'audio' }) {
  const [q, setQ] = useState('');
  const list = useMediaList(kind, q);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-ink/40 p-4" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Choose media" className="flex max-h-[88svh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-soft">
        <div className="flex items-center gap-2 border-b border-ink/10 p-3">
          <Search className="h-4 w-4 text-ink-muted" aria-hidden />
          <input autoFocus className="a-input flex-1" placeholder="Search by file name" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="a-btn" onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        <div className="overflow-y-auto p-3">
          <Uploader compact accept={kind === 'image' ? 'image/jpeg,image/png,image/webp,image/gif,image/avif' : kind === 'audio' ? AUDIO_ACCEPT : 'application/pdf'} onDone={(items) => items[0] && onPick(items[0])} />
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {list.data?.items.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => onPick(m)} className="group block w-full overflow-hidden rounded-xl border border-ink/10 text-left hover:border-brand focus-visible:ring-4 focus-visible:ring-brand/20">
                  <Thumb m={m} className="aspect-square w-full" />
                  <span className="block truncate px-2 py-1 text-[11px] text-ink-muted">{m.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {list.data && !list.data.items.length && <Empty>No media yet.</Empty>}
        </div>
      </div>
    </div>
  );
}

/** Field that stores a media id. */
export function MediaField({ label, value, onChange, kind = 'image', hint }: { label: string; value: string | null | undefined; onChange: (id: string | null) => void; kind?: 'image' | 'document' | 'audio'; hint?: string }) {
  const [open, setOpen] = useState(false);
  const m = useMediaById(value);
  return (
    <div className="space-y-1">
      <p className="text-[13px] font-semibold">{label}</p>
      <div className="flex items-center gap-3">
        {m ? <Thumb m={m} className="h-16 w-16 rounded-lg border border-ink/10" /> : <span className="grid h-16 w-16 place-items-center rounded-lg border border-dashed border-ink/20 text-ink-muted"><ImagePlus className="h-5 w-5" aria-hidden /></span>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="a-btn" onClick={() => setOpen(true)}>{value ? 'Replace' : 'Choose'}</button>
          {value && <button type="button" className="a-btn" onClick={() => onChange(null)}>Clear</button>}
        </div>
      </div>
      {m && <p className="truncate text-xs text-ink-muted">{m.name}</p>}
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
      <MediaPicker open={open} kind={kind} onClose={() => setOpen(false)} onPick={(x) => { onChange(x.id); setOpen(false); }} />
    </div>
  );
}

/** Click/drag on the image to set the focal point (keeps faces visible when cropped). */
export function FocalPicker({ media, x, y, onChange }: { media: Media; x: number; y: number; onChange: (x: number, y: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const set = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    onChange(Math.round(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100))), Math.round(Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100))));
  };
  return (
    <div className="space-y-2">
      <p className="text-[13px] font-semibold">Focal point <span className="font-normal text-ink-muted">— click or drag on the photo (arrow keys nudge)</span></p>
      <div className="flex flex-wrap gap-4">
        <div
          ref={box}
          className="relative w-56 cursor-crosshair touch-none select-none overflow-hidden rounded-xl border border-ink/10"
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            set(e);
          }}
          onPointerMove={(e) => e.buttons && set(e)}
        >
          <img src={bestUrl(media, 640)} alt="" draggable={false} className="block w-full" />
          <button
            type="button"
            aria-label={`Focal point ${x}% ${y}%`}
            className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-brand shadow focus-visible:ring-4 focus-visible:ring-brand/30"
            style={{ left: `${x}%`, top: `${y}%` }}
            onKeyDown={(e) => {
              const d = e.shiftKey ? 5 : 1;
              const m: Record<string, [number, number]> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] };
              if (m[e.key]) {
                e.preventDefault();
                onChange(Math.min(100, Math.max(0, x + m[e.key][0])), Math.min(100, Math.max(0, y + m[e.key][1])));
              }
            }}
          />
        </div>
        <div className="flex gap-2">
          {[['1 / 1', 'Square'], ['4 / 5', 'Portrait'], ['16 / 9', 'Wide']].map(([ar, name]) => (
            <figure key={ar} className="w-24">
              <div className="overflow-hidden rounded-lg border border-ink/10" style={{ aspectRatio: ar }}>
                <img src={bestUrl(media, 320)} alt="" className="h-full w-full object-cover" style={{ objectPosition: `${x}% ${y}%` }} />
              </div>
              <figcaption className="mt-1 text-center text-[11px] text-ink-muted">{name}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Media library page ---------------- */
export function MediaLibraryPage() {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'' | 'image' | 'document' | 'audio'>('');
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<Media | null>(null);
  const list = useMediaList(kind || undefined, q, page);
  return (
    <>
      <PageHeader title="Media library" subtitle="Images and documents used across the site. Uploads are validated by file signature, stripped of metadata and converted into responsive WebP/AVIF sizes." />
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Uploader />
          <div className="flex flex-wrap gap-2">
            <input className="a-input max-w-xs" placeholder="Search by file name" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search media" />
            <select className="a-input w-40" value={kind} onChange={(e) => { setKind(e.target.value as any); setPage(1); }} aria-label="Filter by type">
              <option value="">All types</option>
              <option value="image">Images</option>
              <option value="document">Documents</option>
              <option value="audio">Audio</option>
            </select>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {list.data?.items.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => setSel(m)} className={`block w-full overflow-hidden rounded-xl border bg-white text-left ${sel?.id === m.id ? 'border-brand ring-4 ring-brand/15' : 'border-ink/10 hover:border-brand/40'}`}>
                  <Thumb m={m} className="aspect-square w-full" />
                  <span className="block truncate px-2 pt-1 text-xs font-semibold">{m.name}</span>
                  <span className="block px-2 pb-1.5 text-[11px] text-ink-muted">{m.kind === 'image' ? `${m.width}×${m.height}` : m.kind === 'audio' ? 'Audio' : 'PDF'} · {fmtBytes(m.size)}</span>
                </button>
              </li>
            ))}
          </ul>
          {list.data && list.data.pages > 1 && (
            <div className="flex items-center gap-2">
              <button type="button" className="a-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span className="text-sm text-ink-muted">{page} / {list.data.pages}</span>
              <button type="button" className="a-btn" disabled={page >= list.data.pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </div>
        <div>{sel ? <MediaDetail key={sel.id} m={sel} onDeleted={() => setSel(null)} onChange={setSel} /> : <Empty>Select an item to edit its alt text or focal point.</Empty>}</div>
      </div>
    </>
  );
}

function MediaDetail({ m, onDeleted, onChange }: { m: Media; onDeleted: () => void; onChange: (m: Media) => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const can = useCan();
  const [alt, setAlt] = useState<L>(m.alt ?? { so: '', en: '' });
  const [fx, setFx] = useState(m.focalX);
  const [fy, setFy] = useState(m.focalY);
  const refs = useQuery({ queryKey: ['admin', 'media-refs', m.id], queryFn: () => api<{ references: string[] }>(`/admin/media/${m.id}/references`) });
  const save = async () => {
    try {
      const next = await api<Media>(`/admin/media/${m.id}`, { method: 'PATCH', body: { alt, focalX: fx, focalY: fy } });
      onChange(next);
      toast('ok', 'Media updated');
      void qc.invalidateQueries({ queryKey: ['admin', 'media'] });
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };
  const del = async () => {
    const n = refs.data?.references.length ?? 0;
    if (!(await confirm({ title: 'Delete this file?', body: n ? `It is still used in ${n} place(s). Those places will lose the image.` : 'This permanently removes the file and all its sizes. It cannot be undone.', confirm: 'Delete permanently', danger: true }))) return;
    try {
      await api(`/admin/media/${m.id}${n ? '?force=1' : ''}`, { method: 'DELETE' });
      toast('ok', 'Deleted');
      void qc.invalidateQueries({ queryKey: ['admin', 'media'] });
      onDeleted();
    } catch (e) {
      toast('error', (e as Error).message);
    }
  };
  return (
    <Card title="Details" actions={can('media:write') && <button type="button" className="a-btn text-red-700" onClick={del}><Trash2 className="h-4 w-4" aria-hidden /> Delete</button>}>
      {m.kind === 'image' ? <FocalPicker media={m} x={fx} y={fy} onChange={(x, y) => { setFx(x); setFy(y); }} /> : m.kind === 'audio' ? <audio controls preload="metadata" src={m.original} className="w-full" /> : <a className="a-btn" href={m.original} target="_blank" rel="noreferrer">Open PDF</a>}
      <LInput label="Alternative text (describe the image)" value={alt} onChange={setAlt} />
      <dl className="grid grid-cols-2 gap-1 text-xs text-ink-muted">
        <dt>File</dt><dd className="truncate">{m.name}</dd>
        <dt>Type</dt><dd>{m.mime}</dd>
        <dt>Size</dt><dd>{fmtBytes(m.size)}</dd>
        {m.kind === 'image' && (<><dt>Dimensions</dt><dd>{m.width}×{m.height}</dd><dt>Variants</dt><dd>{m.variants.length}</dd></>)}
      </dl>
      <div>
        <p className="text-[13px] font-semibold">Used in</p>
        {refs.data?.references.length ? (
          <ul className="mt-1 flex flex-wrap gap-1">{refs.data.references.map((r, i) => <li key={i}><Badge tone="info">{r}</Badge></li>)}</ul>
        ) : (
          <p className="text-xs text-ink-muted">Not referenced anywhere.</p>
        )}
      </div>
      <button type="button" className="a-btn-primary" onClick={save}>Save details</button>
    </Card>
  );
}
