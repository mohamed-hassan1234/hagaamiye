import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { bestUrl } from '../components/Picture';
import type { L, Media } from '../lib/types';
import { Badge, Card, Empty, LInput, PageHeader, Select, TextInput, Toggle, emptyL, fmtDate, useConfirm, useToast } from './ui';
import { RevisionsPanel, errorText } from './content';
import { MediaField } from './media';
import { useCan, useUser } from './session';

/* ---------------- Dashboard ---------------- */
export function DashboardPage() {
  const q = useQuery({ queryKey: ['admin', 'dashboard'], queryFn: () => api<{ counts: Record<string, number>; unpublished: string[]; recent: any[] }>('/admin/dashboard') });
  const user = useUser();
  const c = q.data?.counts;
  const stat = (label: string, v: number | undefined, to: string) => (
    <Link to={to} className="rounded-2xl border border-ink/10 bg-white p-4 transition hover:border-brand/40">
      <span className="block font-display text-2xl font-extrabold text-brand-dark">{v ?? '—'}</span>
      <span className="text-xs font-semibold text-ink-muted">{label}</span>
    </Link>
  );
  const linkFor = (u: string) => (u.startsWith('value:') ? '/admin/values' : u === 'site' ? '/admin/site' : u === 'candidate' ? '/admin/candidate' : `/admin/${u}`);
  return (
    <>
      <PageHeader title={`Welcome, ${user.name}`} subtitle="Overview of the campaign site. Feedback counts are anonymous messages, not votes." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stat('Page views (30 days)', c?.views30d, '/admin/analytics')}
        {stat('New feedback', c?.feedbackNew, '/admin/feedback')}
        {stat('Videos', c?.videos, '/admin/videos')}
        {stat('Processing now', c?.processing, '/admin/videos')}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Unpublished drafts">
          {q.data?.unpublished.length ? (
            <ul className="flex flex-wrap gap-2">{q.data.unpublished.map((u) => <li key={u}><Link to={linkFor(u)}><Badge tone="warn">{u}</Badge></Link></li>)}</ul>
          ) : <p className="text-sm text-ink-muted">Everything is published.</p>}
        </Card>
        <Card title="Recent activity">
          {q.data?.recent.length ? (
            <ul className="space-y-1 text-sm">{q.data.recent.map((r) => <li key={r._id} className="flex justify-between gap-2"><span><b>{r.action}</b> {r.summary}</span><span className="shrink-0 text-xs text-ink-muted">{fmtDate(r.createdAt)}</span></li>)}</ul>
          ) : <p className="text-sm text-ink-muted">No activity yet.</p>}
        </Card>
      </div>
    </>
  );
}

/* ---------------- Gallery & Posters (ordered collections) ---------------- */
type CollItem = { id: string; mediaId: string; fileMediaId?: string | null; caption?: L; title?: L; visible: boolean; media: Media | null; file?: Media | null };

export function CollectionPage({ kind }: { kind: 'gallery' | 'posters' }) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const can = useCan();
  const q = useQuery({ queryKey: ['admin', kind], queryFn: () => api<{ items: CollItem[] }>(`/admin/${kind}`) });
  const items = q.data?.items ?? [];
  const reload = () => qc.invalidateQueries({ queryKey: ['admin', kind] });
  const run = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn();
      await reload();
      toast('ok', msg);
    } catch (e) {
      toast('error', errorText(e));
    }
  };
  const [newId, setNewId] = useState<string | null>(null);
  const textKey = kind === 'gallery' ? 'caption' : 'title';
  const move = (i: number, d: number) => {
    const ids = items.map((x) => x.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    void run(() => api(`/admin/${kind}/reorder`, { body: { ids } }), 'Order saved');
  };
  return (
    <>
      <PageHeader title={kind === 'gallery' ? 'Gallery' : 'Campaign posters'} subtitle={kind === 'gallery' ? 'Photos shown at /gallery. Changes apply immediately.' : 'Posters at /posters. Attach the print PDF so visitors can download the full-quality file. Changes apply immediately.'} />
      <div className="space-y-3">
        {items.map((it, i) => (
          <CollRow key={it.id} it={it} kind={kind} textKey={textKey} disabled={!can('media:write')} first={i === 0} last={i === items.length - 1} onUp={() => move(i, -1)} onDown={() => move(i, 1)}
            onSave={(body) => run(() => api(`/admin/${kind}/${it.id}`, { method: 'PUT', body }), 'Saved')}
            onDelete={async () => { if (await confirm({ title: 'Remove this item?', body: 'The image stays in the media library.', confirm: 'Remove', danger: true })) void run(() => api(`/admin/${kind}/${it.id}`, { method: 'DELETE' }), 'Removed'); }}
          />
        ))}
        {!items.length && <Empty>{q.isLoading ? 'Loading…' : 'Nothing here yet.'}</Empty>}
        {can('media:write') && (
          <Card title="Add">
            <MediaField label="Image" value={newId} onChange={setNewId} />
            <button type="button" className="a-btn-primary" disabled={!newId} onClick={() => run(async () => { await api(`/admin/${kind}`, { body: { mediaId: newId } }); setNewId(null); }, 'Added')}>Add to {kind}</button>
          </Card>
        )}
      </div>
    </>
  );
}

function CollRow({ it, kind, textKey, disabled, onSave, onDelete, onUp, onDown, first, last }: { it: CollItem; kind: string; textKey: 'caption' | 'title'; disabled: boolean; onSave: (b: any) => void; onDelete: () => void; onUp: () => void; onDown: () => void; first: boolean; last: boolean }) {
  const [text, setText] = useState<L>((it as any)[textKey] ?? emptyL());
  const [visible, setVisible] = useState(it.visible);
  const [file, setFile] = useState<string | null>(it.fileMediaId ?? null);
  return (
    <Card>
      <fieldset disabled={disabled} className="grid gap-4 md:grid-cols-[140px_1fr]">
        {it.media ? <img src={bestUrl(it.media, 320)} alt="" className="w-full rounded-xl object-cover" /> : <span className="text-xs text-red-700">Image missing</span>}
        <div className="space-y-3">
          <LInput label={textKey === 'caption' ? 'Caption' : 'Title'} value={text} onChange={setText} />
          {kind === 'posters' && <MediaField label="Download file (PDF, optional)" kind="document" value={file} onChange={setFile} />}
          <div className="flex flex-wrap items-center gap-2">
            <Toggle label="Visible" checked={visible} onChange={setVisible} />
            <span className="ml-auto flex gap-1">
              <button type="button" className="a-btn-xs" onClick={onUp} disabled={first} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button type="button" className="a-btn-xs" onClick={onDown} disabled={last} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
              <button type="button" className="a-btn-xs" onClick={() => onSave({ mediaId: it.mediaId, [textKey]: text, visible, ...(kind === 'posters' ? { fileMediaId: file } : {}) })}>Save</button>
              <button type="button" className="a-btn-xs text-red-700" onClick={onDelete}><Trash2 className="inline h-3.5 w-3.5" /> Remove</button>
            </span>
          </div>
        </div>
      </fieldset>
    </Card>
  );
}

/* ---------------- Translations ---------------- */
export function TranslationsPage() {
  const q = useQuery({ queryKey: ['admin', 'translations'], queryFn: () => api<{ items: { key: string; defaults: L; so: string; en: string }[] }>('/admin/translations') });
  const [filter, setFilter] = useState('');
  const items = (q.data?.items ?? []).filter((i) => !filter || `${i.key} ${i.defaults.so} ${i.defaults.en}`.toLowerCase().includes(filter.toLowerCase()));
  return (
    <>
      <PageHeader title="Interface translations" subtitle="Buttons, labels and messages of the public site. Leave a field empty to use the built-in text. Changes apply immediately." />
      <Card>
        <input className="a-input max-w-sm" placeholder="Filter" aria-label="Filter translations" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <ul className="divide-y divide-ink/5">{items.map((i) => <TranslationRow key={i.key} item={i} />)}</ul>
      </Card>
    </>
  );
}
function TranslationRow({ item }: { item: { key: string; defaults: L; so: string; en: string } }) {
  const toast = useToast();
  const can = useCan();
  const [v, setV] = useState({ so: item.so, en: item.en });
  const dirty = v.so !== item.so || v.en !== item.en;
  return (
    <li className="grid gap-2 py-3 md:grid-cols-[180px_1fr_1fr_auto] md:items-center">
      <code className="text-xs text-ink-muted">{item.key}</code>
      {(['so', 'en'] as const).map((l) => (
        <input key={l} lang={l} aria-label={`${item.key} ${l}`} className="a-input" placeholder={item.defaults[l]} value={v[l]} disabled={!can('content:write')} onChange={(e) => setV({ ...v, [l]: e.target.value })} />
      ))}
      <button type="button" className="a-btn-xs" disabled={!dirty} onClick={async () => { try { await api(`/admin/translations/${item.key}`, { method: 'PUT', body: v }); item.so = v.so; item.en = v.en; toast('ok', 'Saved'); } catch (e) { toast('error', errorText(e)); } }}>Save</button>
    </li>
  );
}

/* ---------------- Feedback ---------------- */
export function FeedbackPage() {
  const [status, setStatus] = useState('new');
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const can = useCan();
  const q = useQuery({ queryKey: ['admin', 'feedback', status, page], queryFn: () => api<{ items: any[]; total: number; pages: number }>(`/admin/feedback?${new URLSearchParams({ ...(status ? { status } : {}), page: String(page) })}`) });
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: ['admin', 'feedback'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    } catch (e) {
      toast('error', errorText(e));
    }
  };
  return (
    <>
      <PageHeader title="Feedback" subtitle="Anonymous ideas sent from the chapter pages. No names, emails or IP addresses are stored. This is not voting data." />
      <Card>
        <div className="flex gap-2">
          {['new', 'read', 'archived', ''].map((s) => <button key={s} type="button" className={`a-btn-xs ${status === s ? 'border-brand text-brand-deep' : ''}`} aria-pressed={status === s} onClick={() => { setStatus(s); setPage(1); }}>{s || 'all'}</button>)}
        </div>
        {q.data?.items.length ? (
          <ul className="space-y-2">
            {q.data.items.map((f) => (
              <li key={f._id} className="rounded-xl border border-ink/10 p-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  {f.valueSlug && <Badge tone="info">{f.valueSlug}</Badge>}
                  <Badge tone={f.status === 'new' ? 'warn' : 'neutral'}>{f.status}</Badge>
                  <span>{fmtDate(f.createdAt)}</span>
                  {can('feedback:manage') && (
                    <span className="ml-auto flex gap-1">
                      {f.status !== 'read' && <button type="button" className="a-btn-xs" onClick={() => act(() => api(`/admin/feedback/${f._id}`, { method: 'PATCH', body: { status: 'read' } }))}>Mark read</button>}
                      {f.status !== 'archived' && <button type="button" className="a-btn-xs" onClick={() => act(() => api(`/admin/feedback/${f._id}`, { method: 'PATCH', body: { status: 'archived' } }))}>Archive</button>}
                      <button type="button" className="a-btn-xs text-red-700" onClick={async () => { if (await confirm({ title: 'Delete this message permanently?', confirm: 'Delete', danger: true })) void act(() => api(`/admin/feedback/${f._id}`, { method: 'DELETE' })); }}>Delete</button>
                    </span>
                  )}
                </div>
                <p className="mt-2 whitespace-pre-line text-sm">{f.message}</p>
              </li>
            ))}
          </ul>
        ) : <Empty>{q.isLoading ? 'Loading…' : 'No feedback here.'}</Empty>}
        {q.data && q.data.pages > 1 && (
          <div className="flex items-center gap-2">
            <button type="button" className="a-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="text-sm">{page} / {q.data.pages}</span>
            <button type="button" className="a-btn" disabled={page >= q.data.pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </Card>
    </>
  );
}

/* ---------------- Analytics ---------------- */
export function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const q = useQuery({ queryKey: ['admin', 'analytics', days], queryFn: () => api<{ since: string; byDay: { _id: string; n: number }[]; topPaths: { _id: string; n: number }[]; byEvent: { _id: string; n: number }[]; topVideos: { slug: string; title: L; views: number }[] }>(`/admin/analytics?days=${days}`) });
  const d = q.data;
  const max = Math.max(1, ...(d?.byDay ?? []).map((x) => x.n));
  return (
    <>
      <PageHeader title="Analytics" subtitle="Anonymous, cookie-free daily counters. No personal data, no fingerprinting." actions={<Select label="Period" value={String(days)} onChange={(v) => setDays(Number(v))} options={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }]} />} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Page views per day" className="lg:col-span-2">
          {d?.byDay.length ? (
            <div>
              <div className="flex h-40 items-end gap-[2px]" role="img" aria-label={`Page views per day since ${d.since}`}>
                {d.byDay.map((x) => <div key={x._id} title={`${x._id}: ${x.n}`} className="flex-1 rounded-t bg-brand/80 hover:bg-brand-deep" style={{ height: `${(x.n / max) * 100}%` }} />)}
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-ink-muted"><span>{d.byDay[0]._id}</span><span>max {max}</span><span>{d.byDay[d.byDay.length - 1]._id}</span></div>
            </div>
          ) : <Empty>No data yet.</Empty>}
        </Card>
        <Card title="Top pages">
          <table className="a-table"><tbody>{d?.topPaths.map((p) => <tr key={p._id}><td className="font-mono text-xs">{p._id}</td><td className="text-right">{p.n}</td></tr>)}</tbody></table>
        </Card>
        <Card title="Events">
          <table className="a-table"><tbody>{d?.byEvent.map((p) => <tr key={p._id}><td>{p._id}</td><td className="text-right">{p.n}</td></tr>)}</tbody></table>
        </Card>
        <Card title="Most viewed videos">
          <table className="a-table"><tbody>{d?.topVideos.map((v) => <tr key={v.slug}><td>{v.title.so || v.slug}</td><td className="text-right">{v.views}</td></tr>)}</tbody></table>
        </Card>
      </div>
    </>
  );
}

/* ---------------- Activity log ---------------- */
export function ActivityPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const q = useQuery({ queryKey: ['admin', 'activity', page, action], queryFn: () => api<{ items: any[]; pages: number; total: number }>(`/admin/activity?${new URLSearchParams({ page: String(page), ...(action ? { action } : {}) })}`) });
  return (
    <>
      <PageHeader title="Activity log" subtitle="Every sign-in, save, publish, upload and deletion, with the account that did it." />
      <Card>
        <input className="a-input max-w-xs" placeholder="Filter by action prefix, e.g. video." aria-label="Filter by action" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} />
        <div className="overflow-x-auto">
          <table className="a-table">
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Detail</th></tr></thead>
            <tbody>{q.data?.items.map((r) => <tr key={r._id}><td className="whitespace-nowrap text-xs">{fmtDate(r.createdAt)}</td><td className="text-xs">{r.userEmail}</td><td className="font-semibold">{r.action}</td><td className="text-xs">{r.entityType} {r.entityId}</td><td className="max-w-xs truncate text-xs" title={r.summary}>{r.summary}</td></tr>)}</tbody>
          </table>
        </div>
        {q.data && q.data.pages > 1 && (
          <div className="flex items-center gap-2">
            <button type="button" className="a-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="text-sm">{page} / {q.data.pages}</span>
            <button type="button" className="a-btn" disabled={page >= q.data.pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </Card>
    </>
  );
}

/* ---------------- Users & roles ---------------- */
const ROLE_HELP: Record<string, string> = {
  super_admin: 'Everything, including user management',
  admin: 'All content, settings, media and logs',
  editor: 'Write and publish content, manage feedback',
  media_manager: 'Upload and manage media and videos',
  viewer: 'Read-only access',
};
export function UsersPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const me = useUser();
  const q = useQuery({ queryKey: ['admin', 'users'], queryFn: () => api<{ items: any[]; roles: string[] }>('/admin/users') });
  const [n, setN] = useState({ email: '', name: '', role: 'editor', password: '' });
  const run = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast('ok', msg);
    } catch (e) {
      toast('error', errorText(e));
    }
  };
  const roles = (q.data?.roles ?? Object.keys(ROLE_HELP)).map((r) => ({ value: r, label: `${r} — ${ROLE_HELP[r] ?? ''}` }));
  return (
    <>
      <PageHeader title="Users & roles" subtitle="Accounts that can sign in to this CMS. Passwords need 12+ characters with upper and lower case letters and a number." />
      <Card title="Accounts">
        <div className="overflow-x-auto">
          <table className="a-table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last sign-in</th><th /></tr></thead>
            <tbody>
              {q.data?.items.map((u) => {
                const self = String(u._id) === me.id;
                return (
                  <tr key={u._id}>
                    <td className="font-semibold">{u.name}{self && <span className="ml-1 text-xs text-ink-muted">(you)</span>}</td>
                    <td className="text-xs">{u.email}</td>
                    <td>
                      <select aria-label={`Role for ${u.email}`} className="a-input py-1 text-xs" value={u.role} disabled={self} onChange={(e) => run(() => api(`/admin/users/${u._id}`, { method: 'PATCH', body: { role: e.target.value } }), 'Role updated')}>
                        {roles.map((r) => <option key={r.value} value={r.value}>{r.value}</option>)}
                      </select>
                    </td>
                    <td>{u.active ? <Badge tone="ok">active</Badge> : <Badge>disabled</Badge>}</td>
                    <td className="text-xs">{fmtDate(u.lastLoginAt)}</td>
                    <td className="whitespace-nowrap text-right">
                      {!self && (
                        <>
                          <button type="button" className="a-btn-xs" onClick={() => run(() => api(`/admin/users/${u._id}`, { method: 'PATCH', body: { active: !u.active } }), u.active ? 'Account disabled' : 'Account enabled')}>{u.active ? 'Disable' : 'Enable'}</button>{' '}
                          <button type="button" className="a-btn-xs text-red-700" onClick={async () => { if (await confirm({ title: `Delete ${u.email}?`, body: 'The account is removed and signed out everywhere. Its activity log entries are kept.', confirm: 'Delete account', danger: true })) void run(() => api(`/admin/users/${u._id}`, { method: 'DELETE' }), 'Account deleted'); }}>Delete</button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Add account" className="mt-5">
        <div className="grid gap-3 md:grid-cols-2">
          <TextInput label="Name" value={n.name} onChange={(v) => setN({ ...n, name: v })} />
          <TextInput label="Email" type="email" value={n.email} onChange={(v) => setN({ ...n, email: v })} />
          <Select label="Role" value={n.role} onChange={(v) => setN({ ...n, role: v })} options={roles} />
          <TextInput label="Initial password" type="password" value={n.password} onChange={(v) => setN({ ...n, password: v })} hint="Share it privately; ask them to change it after signing in." />
        </div>
        <button type="button" className="a-btn-primary" disabled={!n.email || !n.name || n.password.length < 12} onClick={() => run(async () => { await api('/admin/users', { body: n }); setN({ email: '', name: '', role: 'editor', password: '' }); }, 'Account created')}>Create account</button>
      </Card>
    </>
  );
}

/* ---------------- Revisions (all) ---------------- */
export function RevisionsPage() {
  const [open, setOpen] = useState(true);
  const [type, setType] = useState('');
  return (
    <>
      <PageHeader title="Revisions" subtitle="Every publish keeps a copy (the newest 50 per item). Restoring copies a version into the draft; publish it to make it live." actions={<><Select label="Content" value={type} onChange={setType} options={[{ value: '', label: 'All' }, ...['site', 'intro', 'animation', 'candidate', 'vision', 'value'].map((t) => ({ value: t, label: t }))]} /><button type="button" className="a-btn self-end" onClick={() => setOpen(true)}>Show list</button></>} />
      <RevisionsPanel key={type} open={open} onClose={() => setOpen(false)} entityType={type || undefined} />
      {!open && <Empty>Choose “Show list” to browse revisions.</Empty>}
    </>
  );
}

/* ---------------- Account ---------------- */
export function AccountPage() {
  const user = useUser();
  const toast = useToast();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  return (
    <>
      <PageHeader title="My account" subtitle={`${user.email} · ${user.role}`} />
      <Card title="Change password" className="max-w-lg">
        <TextInput label="Current password" type="password" value={cur} onChange={setCur} />
        <TextInput label="New password" type="password" value={next} onChange={setNext} hint="12+ characters with upper and lower case letters and a number." />
        <button type="button" className="a-btn-primary" disabled={!cur || next.length < 12} onClick={async () => { try { await api('/auth/change-password', { body: { currentPassword: cur, newPassword: next } }); setCur(''); setNext(''); toast('ok', 'Password changed'); } catch (e) { toast('error', errorText(e)); } }}>Change password</button>
      </Card>
    </>
  );
}
