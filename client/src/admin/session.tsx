import { createContext, useContext, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { api, ApiError } from '../lib/api';

export type Permission = 'read' | 'content:write' | 'content:publish' | 'media:write' | 'settings:write' | 'feedback:manage' | 'users:manage' | 'logs:read';
export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
  permissions: Permission[];
}

const Ctx = createContext<AdminUser | null>(null);
export const useUser = () => useContext(Ctx)!;
export function useCan() {
  const u = useContext(Ctx);
  return (p: Permission) => !!u?.permissions.includes(p);
}

export function SessionGate({ children }: { children: ReactNode }) {
  const me = useQuery({
    queryKey: ['admin', 'me'],
    queryFn: async () => {
      try {
        return (await api<{ user: AdminUser }>('/auth/me')).user;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
  });
  if (me.isLoading) return <div className="grid min-h-[100svh] place-items-center text-sm text-ink-muted" role="status">Loading…</div>;
  if (me.isError) return <div className="grid min-h-[100svh] place-items-center text-sm text-red-700">Could not reach the server. <button type="button" className="a-btn ml-2" onClick={() => me.refetch()}>Retry</button></div>;
  if (!me.data) return <LoginPage />;
  return <Ctx.Provider value={me.data}>{children}</Ctx.Provider>;
}

function LoginPage() {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api<{ user: AdminUser }>('/auth/login', { body: { email, password } });
      qc.setQueryData(['admin', 'me'], r.user);
    } catch (err) {
      setError(err instanceof ApiError ? (err.status === 429 ? 'Too many attempts. Wait a few minutes and try again.' : err.message) : 'Login failed');
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="grid min-h-[100svh] place-items-center bg-brand-mint/50 p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-soft" aria-labelledby="login-title">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-ink text-white"><Lock className="h-5 w-5" aria-hidden /></span>
          <div>
            <h1 id="login-title" className="font-display text-lg font-extrabold text-brand-dark">Zakiya CMS</h1>
            <p className="text-xs text-ink-muted">Sign in to manage the campaign site</p>
          </div>
        </div>
        <label className="block space-y-1">
          <span className="text-[13px] font-semibold">Email</span>
          <input className="a-input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block space-y-1">
          <span className="text-[13px] font-semibold">Password</span>
          <input className="a-input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        <button type="submit" className="a-btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="text-center text-[11px] text-ink-muted">Accounts are created by an administrator. There is no public sign-up.</p>
      </form>
    </main>
  );
}
