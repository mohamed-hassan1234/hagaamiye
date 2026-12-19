import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import type { L } from '../lib/types';

/* ---------------- generic path helpers ---------------- */
export function getAt(obj: any, path: string): any {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
export function setAt<T>(obj: T, path: string, value: unknown): T {
  const keys = path.split('.');
  const clone: any = Array.isArray(obj) ? [...(obj as any)] : { ...(obj as any) };
  let cur = clone;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    const next = cur[k];
    cur[k] = Array.isArray(next) ? [...next] : { ...(next ?? {}) };
    cur = cur[k];
  }
  cur[keys[keys.length - 1]] = value;
  return clone;
}
export const emptyL = (): L => ({ so: '', en: '' });

/* ---------------- toasts ---------------- */
type Toast = { id: number; kind: 'ok' | 'error'; text: string };
const ToastCtx = createContext<(kind: Toast['kind'], text: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setItems((t) => [...t, { id, kind, text }]);
    window.setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[90] flex w-[min(92vw,380px)] flex-col gap-2" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm shadow-soft ${t.kind === 'ok' ? 'border-brand/20 bg-white text-ink' : 'border-red-200 bg-red-50 text-red-800'}`}>
            {t.kind === 'ok' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-ink" aria-hidden /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
            <span className="flex-1">{t.text}</span>
            <button type="button" aria-label="Dismiss" onClick={() => setItems((x) => x.filter((y) => y.id !== t.id))}>
              <X className="h-4 w-4 opacity-60" />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------------- confirm dialog ---------------- */
type ConfirmOpts = { title: string; body?: ReactNode; confirm?: string; danger?: boolean };
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const ask = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setState({ ...o, resolve })), []);
  const close = (v: boolean) => {
    state?.resolve(v);
    setState(null);
  };
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (state) btn.current?.focus();
  }, [state]);
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      {state && (
        <div className="fixed inset-0 z-[95] grid place-items-center bg-ink/40 p-4" onKeyDown={(e) => e.key === 'Escape' && close(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-soft">
            <h2 id="confirm-title" className="font-display text-lg font-bold">{state.title}</h2>
            {state.body && <div className="mt-2 text-sm text-ink-muted">{state.body}</div>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="a-btn" onClick={() => close(false)}>Cancel</button>
              <button ref={btn} type="button" className={state.danger ? 'a-btn-danger' : 'a-btn-primary'} onClick={() => close(true)}>
                {state.confirm ?? 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmCtx.Provider>
  );
}

/* ---------------- form primitives ---------------- */
export function Field({ label, hint, children, error }: { label: string; hint?: ReactNode; children: (id: string) => ReactNode; error?: string }) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-[13px] font-semibold text-ink">{label}</label>
      {children(id)}
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
      {error && <p className="text-xs font-semibold text-red-700">{error}</p>}
    </div>
  );
}

export function TextInput({ label, value, onChange, hint, multiline, rows = 3, placeholder, type = 'text', maxLength }: { label: string; value: string; onChange: (v: string) => void; hint?: ReactNode; multiline?: boolean; rows?: number; placeholder?: string; type?: string; maxLength?: number }) {
  return (
    <Field label={label} hint={hint}>
      {(id) =>
        multiline ? (
          <textarea id={id} className="a-input min-h-[80px]" rows={rows} value={value ?? ''} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input id={id} type={type} className="a-input" value={value ?? ''} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
        )
      }
    </Field>
  );
}

/** Somali + English side by side. Somali is primary and is the fallback for empty English. */
export function LInput({ label, value, onChange, multiline, rows, hint }: { label: string; value: L | undefined; onChange: (v: L) => void; multiline?: boolean; rows?: number; hint?: ReactNode }) {
  const v = value ?? emptyL();
  const id = useId();
  return (
    <fieldset className="space-y-1">
      <legend className="text-[13px] font-semibold text-ink">{label}</legend>
      <div className="grid gap-2 md:grid-cols-2">
        {(['so', 'en'] as const).map((lang) => (
          <label key={lang} className="relative block" htmlFor={`${id}-${lang}`}>
            <span className="pointer-events-none absolute right-2 top-1.5 rounded bg-brand-mint px-1.5 text-[10px] font-bold uppercase text-brand-deep">{lang}</span>
            {multiline ? (
              <textarea id={`${id}-${lang}`} lang={lang} className="a-input min-h-[80px] pr-10" rows={rows ?? 3} value={v[lang]} onChange={(e) => onChange({ ...v, [lang]: e.target.value })} />
            ) : (
              <input id={`${id}-${lang}`} lang={lang} className="a-input pr-10" value={v[lang]} onChange={(e) => onChange({ ...v, [lang]: e.target.value })} />
            )}
          </label>
        ))}
      </div>
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </fieldset>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" className="peer sr-only" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-ink/20 transition peer-checked:bg-brand peer-focus-visible:ring-4 peer-focus-visible:ring-brand/20 after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4" />
      <span>
        <span className="block text-[13px] font-semibold">{label}</span>
        {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function Select<T extends string>({ label, value, onChange, options, hint }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <select id={id} className="a-input" value={value} onChange={(e) => onChange(e.target.value as T)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function NumberInput({ label, value, onChange, min, max, step = 1, hint }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <div className="flex items-center gap-3">
          {min !== undefined && max !== undefined && <input aria-hidden tabIndex={-1} type="range" className="flex-1 accent-[#109C55]" min={min} max={max} step={step} value={value ?? 0} onChange={(e) => onChange(Number(e.target.value))} />}
          <input id={id} type="number" className="a-input w-24" min={min} max={max} step={step} value={value ?? 0} onChange={(e) => onChange(Number(e.target.value))} />
        </div>
      )}
    </Field>
  );
}

export function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      {(id) => (
        <div className="flex items-center gap-2">
          <input aria-label={`${label} picker`} type="color" className="h-10 w-12 cursor-pointer rounded border border-ink/15" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} />
          <input id={id} className="a-input w-32 font-mono" value={value} onChange={(e) => onChange(e.target.value)} pattern="#[0-9a-fA-F]{6}" />
        </div>
      )}
    </Field>
  );
}

/** Reorderable list with add/remove and keyboard-accessible move buttons. */
export function ListEditor<T>({ label, items, onChange, make, render, max = 50, addLabel = 'Add item' }: { label: string; items: T[]; onChange: (v: T[]) => void; make: () => T; render: (item: T, set: (v: T) => void, index: number) => ReactNode; max?: number; addLabel?: string }) {
  const list = items ?? [];
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-semibold">{label} <span className="font-normal text-ink-muted">({list.length})</span></legend>
      {list.map((it, i) => (
        <div key={i} className="rounded-xl border border-ink/10 bg-white p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-ink-muted">
            <span>#{i + 1}</span>
            <span className="flex gap-1">
              <button type="button" className="a-btn-xs" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move item ${i + 1} up`}>↑</button>
              <button type="button" className="a-btn-xs" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label={`Move item ${i + 1} down`}>↓</button>
              <button type="button" className="a-btn-xs text-red-700" onClick={() => onChange(list.filter((_, k) => k !== i))} aria-label={`Remove item ${i + 1}`}>Remove</button>
            </span>
          </div>
          {render(it, (v) => onChange(list.map((x, k) => (k === i ? v : x))), i)}
        </div>
      ))}
      {list.length < max && (
        <button type="button" className="a-btn" onClick={() => onChange([...list, make()])}>+ {addLabel}</button>
      )}
    </fieldset>
  );
}

export function Card({ title, children, actions, className = '' }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-ink/10 bg-white p-4 shadow-sm md:p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="font-display text-base font-bold text-ink">{title}</h2>}
          {actions}
        </div>
      )}
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-brand-dark">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'ok' | 'warn' | 'error' | 'info'; children: ReactNode }) {
  const map = { neutral: 'bg-ink/5 text-ink-muted', ok: 'bg-brand-mint text-brand-deep', warn: 'bg-amber-50 text-amber-800', error: 'bg-red-50 text-red-800', info: 'bg-sky-50 text-sky-800' };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${map[tone]}`}>{children}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-ink/15 p-6 text-center text-sm text-ink-muted">{children}</p>;
}

/** Warn before leaving the page with unsaved changes (tab close/reload). */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
}

export const fmtDate = (d?: string | Date | null) => (d ? new Date(d).toLocaleString() : '—');
export const fmtBytes = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
