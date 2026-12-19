import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity, BarChart3, BookOpenText, Clapperboard, Film, Compass, ExternalLink, FileImage, FolderTree, Gauge, History, Image, Images, Languages, LayoutDashboard, LayoutTemplate, Lightbulb, LogOut, Menu, MessageSquareText, Navigation, PanelBottom, PanelTop, Search, ShieldCheck, Sparkles, UserRound, UserSquare2, Users, Wand2, X,
} from 'lucide-react';
import { api } from '../lib/api';
import { ConfirmProvider, ToastProvider } from './ui';
import { SessionGate, useCan, useUser, type Permission } from './session';
import { MediaLibraryPage } from './media';
import { AnimationEditor, CandidateEditor, IntroEditor, SiteEditor, VisionEditor } from './modules';
import { InitiativesPage, StoriesPage, ValueEditorPage, ValuesListPage } from './values';
import { CategoriesPage, VideoEditorPage, VideosPage } from './videos';
import { AccountPage, ActivityPage, AnalyticsPage, CollectionPage, DashboardPage, FeedbackPage, RevisionsPage, TranslationsPage, UsersPage } from './misc';

type Item = { to: string; label: string; icon: typeof Gauge; perm?: Permission };
const NAV: { group: string; items: Item[] }[] = [
  { group: 'Overview', items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    group: 'Experience',
    items: [
      { to: '/admin/intro', label: 'Introduction', icon: Sparkles },
      { to: '/admin/animation', label: 'Animation', icon: Wand2 },
      { to: '/admin/vision', label: 'Vision page', icon: LayoutTemplate },
      { to: '/admin/vision/anchors', label: 'Node positions', icon: Compass },
      { to: '/admin/values', label: 'Values & chapters', icon: BookOpenText },
      { to: '/admin/stories', label: 'Animated stories', icon: Film },
      { to: '/admin/initiatives', label: 'Initiatives', icon: Lightbulb },
    ],
  },
  {
    group: 'Candidate',
    items: [
      { to: '/admin/candidate', label: 'Profile', icon: UserSquare2 },
      { to: '/admin/candidate/portrait', label: 'Portrait & photos', icon: UserRound },
    ],
  },
  {
    group: 'Media',
    items: [
      { to: '/admin/videos', label: 'Videos', icon: Clapperboard },
      { to: '/admin/video-categories', label: 'Video categories', icon: FolderTree },
      { to: '/admin/media', label: 'Media library', icon: Image },
      { to: '/admin/gallery', label: 'Gallery', icon: Images },
      { to: '/admin/posters', label: 'Posters', icon: FileImage },
    ],
  },
  {
    group: 'Site',
    items: [
      { to: '/admin/site', label: 'Identity', icon: ShieldCheck },
      { to: '/admin/site/header', label: 'Header', icon: PanelTop },
      { to: '/admin/site/footer', label: 'Footer & social', icon: PanelBottom },
      { to: '/admin/site/navigation', label: 'Navigation', icon: Navigation },
      { to: '/admin/site/seo', label: 'SEO & sharing', icon: Search },
      { to: '/admin/site/privacy', label: 'Privacy notice', icon: ShieldCheck },
      { to: '/admin/translations', label: 'Translations', icon: Languages },
    ],
  },
  {
    group: 'Audience',
    items: [
      { to: '/admin/feedback', label: 'Feedback', icon: MessageSquareText },
      { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    group: 'Administration',
    items: [
      { to: '/admin/users', label: 'Users & roles', icon: Users, perm: 'users:manage' },
      { to: '/admin/activity', label: 'Activity log', icon: Activity, perm: 'logs:read' },
      { to: '/admin/revisions', label: 'Revisions', icon: History },
    ],
  },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const can = useCan();
  return (
    <nav aria-label="CMS" className="space-y-4 p-3">
      {NAV.map((g) => {
        const items = g.items.filter((i) => !i.perm || can(i.perm));
        if (!items.length) return null;
        return (
          <div key={g.group}>
            <p className="px-2 pb-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink-muted/80">{g.group}</p>
            <ul>
              {items.map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    end
                    onClick={onNavigate}
                    className={({ isActive }) => `flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] font-semibold transition ${isActive ? 'bg-brand-ink text-white' : 'text-ink hover:bg-brand-mint hover:text-brand-deep'}`}
                  >
                    <i.icon className="h-4 w-4 shrink-0" aria-hidden />
                    {i.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function Shell() {
  const user = useUser();
  const qc = useQueryClient();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.title = 'Zakiya CMS';
    const meta = document.querySelector('meta[name=robots]') ?? Object.assign(document.createElement('meta'), { name: 'robots' });
    meta.setAttribute('content', 'noindex, nofollow');
    document.head.appendChild(meta);
  }, []);
  useEffect(() => {
    document.getElementById('admin-main')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  const logout = async () => {
    try {
      await api('/auth/logout', { body: {} });
    } finally {
      qc.clear();
      qc.setQueryData(['admin', 'me'], null);
    }
  };
  return (
    <div className="min-h-[100svh] bg-[#F6F9F7] text-ink">
      <a href="#admin-main" className="sr-only-focusable absolute left-2 top-2 z-[100] rounded bg-white px-3 py-2 text-sm font-semibold shadow">Skip to content</a>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-ink/10 bg-white px-3 md:px-4">
        <button type="button" className="a-btn lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}</button>
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-ink font-display font-extrabold text-white">Z</span>
        <span className="font-display font-extrabold text-brand-dark">Zakiya CMS</span>
        <a href="/vision" target="_blank" rel="noreferrer" className="ml-2 hidden items-center gap-1 text-xs font-semibold text-brand-deep hover:underline sm:inline-flex">View site <ExternalLink className="h-3 w-3" aria-hidden /></a>
        <span className="ml-auto hidden text-right text-xs leading-tight sm:block">
          <NavLink to="/admin/account" className="font-semibold hover:underline">{user.name}</NavLink>
          <span className="block text-ink-muted">{user.role}</span>
        </span>
        <button type="button" className="a-btn" onClick={logout}><LogOut className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Sign out</span></button>
      </header>
      <div className="flex">
        <aside className="sticky top-14 hidden h-[calc(100svh-3.5rem)] w-60 shrink-0 overflow-y-auto border-r border-ink/10 bg-white lg:block">
          <Sidebar />
        </aside>
        {open && (
          <div className="fixed inset-0 top-14 z-40 bg-ink/30 lg:hidden" onClick={() => setOpen(false)}>
            <aside className="h-full w-72 overflow-y-auto bg-white" onClick={(e) => e.stopPropagation()}>
              <Sidebar onNavigate={() => setOpen(false)} />
            </aside>
          </div>
        )}
        <main id="admin-main" tabIndex={-1} className="min-w-0 flex-1 px-4 py-5 outline-none focus:outline-none focus-visible:outline-none md:px-6" style={{ outline: "none", boxShadow: "none" }}>
          <Routes>
            <Route index element={<DashboardPage />} />
            <Route path="intro" element={<IntroEditor />} />
            <Route path="animation" element={<AnimationEditor />} />
            <Route path="vision" element={<VisionEditor section="page" />} />
            <Route path="vision/anchors" element={<VisionEditor section="anchors" />} />
            <Route path="values" element={<ValuesListPage />} />
            <Route path="stories" element={<StoriesPage />} />
            <Route path="values/:id" element={<ValueEditorPage />} />
            <Route path="initiatives" element={<InitiativesPage />} />
            <Route path="candidate" element={<CandidateEditor section="profile" />} />
            <Route path="candidate/portrait" element={<CandidateEditor section="portrait" />} />
            <Route path="videos" element={<VideosPage />} />
            <Route path="videos/:id" element={<VideoEditorPage />} />
            <Route path="video-categories" element={<CategoriesPage />} />
            <Route path="media" element={<MediaLibraryPage />} />
            <Route path="gallery" element={<CollectionPage key="gallery" kind="gallery" />} />
            <Route path="posters" element={<CollectionPage key="posters" kind="posters" />} />
            <Route path="site" element={<SiteEditor section="identity" />} />
            <Route path="site/:section" element={<SiteSectionRoute />} />
            <Route path="translations" element={<TranslationsPage />} />
            <Route path="feedback" element={<FeedbackPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="activity" element={<ActivityPage />} />
            <Route path="revisions" element={<RevisionsPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function SiteSectionRoute() {
  const section = useLocation().pathname.split('/').pop() as any;
  if (!['header', 'footer', 'navigation', 'seo', 'privacy'].includes(section)) return <Navigate to="/admin/site" replace />;
  return <SiteEditor section={section} />;
}

export default function AdminApp() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <SessionGate>
          <Shell />
        </SessionGate>
      </ConfirmProvider>
    </ToastProvider>
  );
}
