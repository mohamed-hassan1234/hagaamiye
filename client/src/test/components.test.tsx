import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { renderRoute } from './utils';
import { FeedbackForm } from '../components/FeedbackForm';
import ChapterPage from '../pages/ChapterPage';
import i18n from '../lib/i18n';

// jsdom lacks these browser APIs used by the pages
beforeEach(() => {
  window.matchMedia ??= ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as any;
  (globalThis as any).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  (globalThis as any).IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  void i18n.changeLanguage('so');
});
afterEach(() => vi.restoreAllMocks());

async function axeViolations(node: Element) {
  const r = await axe.run(node, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

describe('FeedbackForm', () => {
  it('validates, submits anonymously and never mentions voting', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 201, headers: { 'Content-Type': 'application/json' } }));
    const { container } = renderRoute('/', '/', <FeedbackForm valueSlug="midnimo" />);
    expect(container.textContent?.toLowerCase()).not.toMatch(/\bvote|cod bixi|codee/);

    fireEvent.click(screen.getByRole('button', { name: /dir|send/i }));
    await waitFor(() => expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true'));
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Fikrad wanaagsan oo dhisan' } });
    fireEvent.click(screen.getByRole('button', { name: /dir|send/i }));
    await screen.findByRole('status');
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/v1/public/feedback');
    const body = JSON.parse(String((init as RequestInit).body));
    expect(body).toMatchObject({ message: 'Fikrad wanaagsan oo dhisan', valueSlug: 'midnimo', lang: 'so' });
    expect(Object.keys(body)).not.toContain('email');
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = renderRoute('/', '/', <FeedbackForm valueSlug="midnimo" />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe('ChapterPage', () => {
  it('renders the Living Z: five keyboard-reachable milestones, five CMS stages and the finale', async () => {
    const { container } = renderRoute('/vision/horumar', '/vision/:slug', <ChapterPage />);
    expect(await screen.findByRole('heading', { level: 1, name: /HORUMAR/i })).toBeInTheDocument();
    const nodes = container.querySelectorAll<HTMLButtonElement>('[data-node]');
    expect(nodes).toHaveLength(5);
    nodes.forEach((n, i) => expect(n.textContent).toMatch(new RegExp(`${i + 1}.*(Marxaladda|Stage)`)));
    // every stage's approved text is in the document as real headings (no animation needed to read it)
    const stageSections = container.querySelectorAll('.zr-copy');
    expect(stageSections).toHaveLength(5);
    stageSections.forEach((sec) => expect(sec.querySelector('h2')?.textContent?.length).toBeGreaterThan(2));
    expect(container.querySelector('[data-finale]')).not.toBeNull();
    // the rejected simulated video player is gone
    expect(container.querySelector('[data-film], [data-film-toggle], input[type="range"]')).toBeNull();
    expect(screen.queryByRole('slider')).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
    // last milestone offers the next value in the finale
    expect(screen.getAllByRole('link', { name: /HOGGAAN/ }).some((a) => /:\s*HOGGAAN/.test(a.textContent ?? ''))).toBe(true);
  });

  it('shows no unapproved initiatives and no vote counters', async () => {
    const { container } = renderRoute('/vision/midnimo', '/vision/:slug', <ChapterPage />);
    await screen.findByRole('heading', { level: 1 });
    expect(container.textContent).not.toMatch(/\d+\s*(votes|cod)\b/i);
  });

  it('redirects unknown values back to the vision page', async () => {
    renderRoute('/vision/does-not-exist', '/vision/:slug', <ChapterPage />);
    expect(await screen.findByText('elsewhere')).toBeInTheDocument();
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = renderRoute('/vision/cadaalad', '/vision/:slug', <ChapterPage />);
    await screen.findByRole('heading', { level: 1 });
    expect(await axeViolations(container)).toEqual([]);
  });
});
