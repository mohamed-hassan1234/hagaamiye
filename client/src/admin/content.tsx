import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { History, Monitor, RotateCcw, Smartphone, Upload, Save, Eye, EyeOff } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { Badge, Empty, fmtDate, useConfirm, useToast, useUnsavedWarning } from './ui';
import { useCan } from './session';

export interface EntityState<T> {
  draft: T;
  published: T | null;
  publishedAt: string | null;
  draftUpdatedAt?: string | null;
  version: number;
  hasUnpublishedChanges: boolean;
  id?: string;
  slug?: string;
}

/** Validation errors from the API (Zod issues) flattened into "path: message" lines. */
export function errorText(e: unknown) {
  if (e instanceof ApiError) {
    const issues = (e.details as any)?.issues ?? e.details;
    if (Array.isArray(issues) && issues.length) return `${e.message}: ${issues.slice(0, 4).map((i: any) => `${(i.path ?? []).join('.')} — ${i.message}`).join('; ')}`;
    return e.message;
  }
  return (e as Error)?.message ?? 'Something went wrong';
}

/** Tell any open preview frame to reload draft content. */
export function refreshPreviews() {
  document.querySelectorAll<HTMLIFrameElement>('iframe[data-preview]').forEach((f) => f.contentWindow?.postMessage({ type: 'zk:refresh' }, window.location.origin));
}

/**
 * Draft editing for a singleton (`/admin/content/:key`) or a value (`/admin/values/:id`).
 * The local copy is only sent on "Save draft"; publishing first saves pending edits.
 */
export function useEntity<T>(base: string, queryKey: unknown[]) {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey, queryFn: () => api<EntityState<T>>(base) });
  const [local, setLocal] = useState<T | null>(null);
  const [busy, setBusy] = useState<'' | 'save' | 'publish' | 'discard'>('');
  const loaded = useRef<string>('');

  useEffect(() => {
    if (q.data && !local) {
      setLocal(q.data.draft);
      loaded.current = JSON.stringify(q.data.draft);
    }
  }, [q.data, local]);

  const dirty = !!local && JSON.stringify(local) !== loaded.current;
  useUnsavedWarning(dirty);

  const accept = (s: EntityState<T>) => {
    qc.setQueryData(queryKey, s);
    setLocal(s.draft);
    loaded.current = JSON.stringify(s.draft);
    void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    refreshPreviews();
  };

  const save = async (extra: Record<string, unknown> = {}) => {
    if (!local) return false;
    setBusy('save');
    try {
      accept(await api<EntityState<T>>(base, { method: 'PUT', body: { data: local, ...extra } }));
      toast('ok', 'Draft saved — not public yet');
      return true;
    } catch (e) {
      toast('error', errorText(e));
      return false;
    } finally {
      setBusy('');
    }
  };
  const publish = async () => {
    if (dirty && !(await save())) return;
    setBusy('publish');
    try {
      accept(await api<EntityState<T>>(`${base}/publish`, { body: {} }));
      toast('ok', 'Published — live on the website');
      void qc.invalidateQueries({ queryKey: ['admin', 'revisions'] });
    } catch (e) {
      toast('error', errorText(e));
    } finally {
      setBusy('');
    }
  };
  const discard = async () => {
    setBusy('discard');
    try {
      if (base.includes('/content/')) accept(await api<EntityState<T>>(`${base}/discard`, { body: {} }));
      else if (q.data?.published) accept(await api<EntityState<T>>(base, { method: 'PUT', body: { data: q.data.published } }));
      toast('ok', 'Draft reset to the published version');
    } catch (e) {
      toast('error', errorText(e));
    } finally {
      setBusy('');
    }
  };
  const reload = async () => {
    const r = await q.refetch();
    if (r.data) {
      setLocal(r.data.draft);
      loaded.current = JSON.stringify(r.data.draft);
    }
  };
  return { q, state: q.data, local, setLocal, dirty, busy, save, publish, discard, reload };
}

/** Sticky action bar: status, save draft, publish, discard, preview toggle, revisions. */
export function DraftBar({ e, canWrite, canPublish, onPreview, previewOn, onHistory }: { e: ReturnType<typeof useEntity<any>>; canWrite: boolean; canPublish: boolean; onPreview?: () => void; previewOn?: boolean; onHistory?: () => void }) {
  const confirm = useConfirm();
  const s = e.state;
  return (
    <div className="sticky top-14 z-20 -mx-4 mb-4 flex flex-wrap items-center gap-2 border-b border-ink/10 bg-white/95 px-4 py-2.5 backdrop-blur md:-mx-6 md:px-6">
      <div className="mr-auto flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        {e.dirty ? <Badge tone="warn">Unsaved edits</Badge> : s?.hasUnpublishedChanges ? <Badge tone="info">Draft differs from live</Badge> : <Badge tone="ok">Live = draft</Badge>}
        <span>v{s?.version ?? 0} · published {fmtDate(s?.publishedAt)}</span>
      </div>
      {onHistory && <button type="button" className="a-btn" onClick={onHistory}><History className="h-4 w-4" aria-hidden /> Revisions</button>}
      {onPreview && <button type="button" className="a-btn" onClick={onPreview} aria-pressed={previewOn}>{previewOn ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />} Preview</button>}
      {canWrite && (
        <button
          type="button"
          className="a-btn"
          disabled={!!e.busy || (!e.dirty && !s?.hasUnpublishedChanges) || !s?.published}
          onClick={async () => {
            if (await confirm({ title: 'Discard draft changes?', body: 'The draft will be reset to the currently published version. Unpublished edits are lost.', confirm: 'Discard', danger: true })) void e.discard();
          }}
        >
          <RotateCcw className="h-4 w-4" aria-hidden /> Discard
        </button>
      )}
      {canWrite && <button type="button" className="a-btn" disabled={!e.dirty || !!e.busy} onClick={() => e.save()}><Save className="h-4 w-4" aria-hidden /> {e.busy === 'save' ? 'Saving…' : 'Save draft'}</button>}
      {canPublish && (
        <button
          type="button"
          className="a-btn-primary"
          disabled={!!e.busy || (!e.dirty && !s?.hasUnpublishedChanges)}
          onClick={async () => {
            if (await confirm({ title: 'Publish to the live website?', body: 'Visitors will see these changes immediately. A revision is kept so you can restore the previous version.', confirm: 'Publish' })) void e.publish();
          }}
        >
          <Upload className="h-4 w-4" aria-hidden /> {e.busy === 'publish' ? 'Publishing…' : 'Publish'}
        </button>
      )}
    </div>
  );
}

/** 1280px-wide desktop frame scaled down to fit the available width. */
function ScaledFrame({ src }: { src: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / 1280)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="relative w-full overflow-hidden" style={{ height: 800 * scale }}>
      <iframe data-preview title="Desktop preview" src={src} className="absolute left-0 top-0 origin-top-left border-0" style={{ width: 1280, height: 800, transform: `scale(${scale})` }} />
    </div>
  );
}

/** Live preview of draft content inside the real site (desktop / mobile widths). */
export function PreviewPane({ path }: { path: string }) {
  const [mode, setMode] = useState<'desktop' | 'mobile'>('desktop');
  const [nonce, setNonce] = useState(0);
  const [base, hash = ''] = path.split('#');
  const url = `${base}${base.includes('?') ? '&' : '?'}preview=1&motion=reduced${hash ? `#${hash}` : ''}`;
  return (
    <div className="rounded-2xl border border-ink/10 bg-ink/[0.03] p-2">
      <div className="mb-2 flex items-center gap-1 px-1">
        <span className="mr-auto text-xs font-semibold text-ink-muted">Draft preview · {path}</span>
        <button type="button" className={`a-btn-xs ${mode === 'desktop' ? 'border-brand text-brand-deep' : ''}`} onClick={() => setMode('desktop')} aria-pressed={mode === 'desktop'}><Monitor className="inline h-3.5 w-3.5" aria-hidden /> Desktop</button>
        <button type="button" className={`a-btn-xs ${mode === 'mobile' ? 'border-brand text-brand-deep' : ''}`} onClick={() => setMode('mobile')} aria-pressed={mode === 'mobile'}><Smartphone className="inline h-3.5 w-3.5" aria-hidden /> Mobile</button>
        <button type="button" className="a-btn-xs" onClick={() => setNonce((n) => n + 1)}>Reload</button>
      </div>
      <div className="flex justify-center overflow-hidden rounded-xl bg-white">
        {mode === 'desktop' ? (
          <ScaledFrame key={nonce} src={url} />
        ) : (
          <iframe key={nonce} data-preview title="Mobile preview" src={url} className="border-0" style={{ width: 375, height: 700 }} />
        )}
      </div>
      <p className="mt-2 px-1 text-[11px] text-ink-muted">Saved drafts appear here; unsaved edits appear after “Save draft”. Animations are reduced in the preview.</p>
    </div>
  );
}

interface Revision {
  _id: string;
  entityType: string;
  entityId: string;
  version: number;
  action: string;
  label: string;
  createdByEmail?: string;
  createdAt: string;
}

export function RevisionsPanel({ entityType, entityId, onRestored, open, onClose }: { entityType?: string; entityId?: string; onRestored?: () => void; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const can = useCan();
  const q = useQuery({ queryKey: ['admin', 'revisions', entityType, entityId], queryFn: () => api<{ items: Revision[] }>(`/admin/revisions?${new URLSearchParams({ ...(entityType ? { entityType } : {}), ...(entityId ? { entityId } : {}) })}`), enabled: open });
  if (!open) return null;
  const restore = async (r: Revision) => {
    if (!(await confirm({ title: `Restore version ${r.version}?`, body: 'It is copied into the draft. Nothing changes on the live site until you publish.', confirm: 'Restore to draft' }))) return;
    try {
      await api(`/admin/revisions/${r._id}/restore`, { body: {} });
      toast('ok', `Version ${r.version} restored to draft`);
      onRestored?.();
      refreshPreviews();
    } catch (e) {
      toast('error', errorText(e));
    }
  };
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-ink/30" onClick={onClose} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label="Revisions" className="h-full w-full max-w-md overflow-y-auto bg-white p-5 shadow-soft" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Revisions</h2>
          <button type="button" className="a-btn" onClick={onClose} autoFocus>Close</button>
        </div>
        {q.data?.items.length ? (
          <ol className="space-y-2">
            {q.data.items.map((r) => (
              <li key={r._id} className="rounded-xl border border-ink/10 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">v{r.version} · {r.entityType}{r.label ? ` · ${r.label}` : ''}</span>
                  <Badge tone={r.action === 'publish' ? 'ok' : 'info'}>{r.action}</Badge>
                </div>
                <p className="mt-1 text-xs text-ink-muted">{fmtDate(r.createdAt)}{r.createdByEmail ? ` · ${r.createdByEmail}` : ''}</p>
                {can('content:write') && <button type="button" className="a-btn-xs mt-2" onClick={() => restore(r)}>Restore to draft</button>}
              </li>
            ))}
          </ol>
        ) : (
          <Empty>{q.isLoading ? 'Loading…' : 'No published versions yet.'}</Empty>
        )}
      </aside>
    </div>
  );
}

/** Layout used by every content editor: form on the left, optional live preview on the right. */
export function EditorLayout({ bar, children, preview }: { bar: ReactNode; children: ReactNode; preview?: ReactNode }) {
  return (
    <>
      {bar}
      <div className={preview ? 'grid gap-5 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''}>
        <div className="min-w-0 space-y-5">{children}</div>
        {preview && <div className="min-w-0 2xl:sticky 2xl:top-16 2xl:self-start">{preview}</div>}
      </div>
    </>
  );
}
