import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { capabilitiesOf } from '@/features/auth/capabilities';
import { NAVIGATION_ITEMS, activeNavItem } from '@/features/auth/navigation-items';
import { useNavState } from '@/features/auth/use-nav-state';
import { AppSidebar } from './app-sidebar';

const acting = vi.hoisted(() => ({ roles: ['manager_approver', 'Manager'] as readonly string[] }));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => capabilitiesOf(acting.roles) }));
vi.mock('@/api/v2/queries/feature-flags', () => ({
  useFeatureFlags: () => ({ data: { items: [{ key: 'v2.downtimeAnalysis', enabled: true }, { key: 'v2.codesAdmin', enabled: true }] } }),
}));
vi.mock('@/app/routes', () => ({ preloadRoute: vi.fn() }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: { tenant: { id: 't1', name: 'Marun Petrochemical' } } }) }));
const inbox = vi.hoisted(() => ({ items: [] as unknown[], nextCursor: undefined as string | undefined }));
vi.mock('@/api/v2/queries/approvals', () => ({ useApprovalInbox: () => ({ query: { data: { pages: [inbox] } } }) }));

function Harness() {
  const nav = useNavState('u-test');
  return <AppSidebar nav={nav} />;
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <TooltipProvider>
        <Harness />
      </TooltipProvider>
    </MemoryRouter>,
  );

describe('AppSidebar', () => {
  it('the rail lists every PLA and Downtime page (owner D4-B) and the expanded group opens every page with its scope', async () => {
    window.localStorage.clear();
    renderAt('/downtime/causes?units=u1&products=p1');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    expect(within(nav).getByRole('link', { name: 'Causes & Pareto' })).toHaveAttribute('aria-current', 'page');
    // on the rail an item is named by its full name: the two overviews read "Downtime analysis" / "Production loss analysis"
    for (const name of ['Downtime analysis', 'Stops & timeline', 'Trends & comparisons', 'Reliability (MTBF/MTTR)', 'Production loss analysis', 'Loss breakdown', 'Capacity gap', 'Period accounting']) {
      expect(within(nav).getByRole('link', { name })).toBeInTheDocument();
    }
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    expect(within(nav).getByRole('button', { name: 'Downtime analysis' })).toHaveAttribute('aria-expanded', 'true');
    expect(within(nav).getByRole('link', { name: 'Stops & timeline' })).toHaveAttribute('href', '/downtime/stops?units=u1&products=p1');
    expect(within(nav).getByRole('link', { name: 'Downtime overview' })).not.toHaveAttribute('aria-current');
    // other sections start closed (accordion); their links keep the scope
    expect(within(nav).getByRole('link', { name: 'Loss valuation', hidden: true })).toHaveAttribute('href', '/pla-analytics/valuation?units=u1');
  });

  it('carries the shared analysis context (B-8) from the Event Hub to Downtime, PLA and Reports, not to other modules', async () => {
    window.localStorage.clear();
    renderAt('/events?window=24h&units=u1&kinds=downtime');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    expect(within(nav).getByRole('link', { name: 'Event Hub' })).toHaveAttribute('href', '/events?window=24h&units=u1&kinds=downtime');
    expect(within(nav).getByRole('link', { name: 'Downtime overview', hidden: true })).toHaveAttribute('href', '/downtime?window=24h&units=u1');
    expect(within(nav).getByRole('link', { name: 'PLA overview', hidden: true })).toHaveAttribute('href', '/pla-analytics?window=24h&units=u1');
    expect(within(nav).getByRole('link', { name: 'Reports', hidden: true })).toHaveAttribute('href', '/reports?window=24h&units=u1');
    expect(within(nav).getByRole('link', { name: 'My work' })).toHaveAttribute('href', '/my-queue');
    expect(within(nav).getByRole('link', { name: 'RCA analysis', hidden: true })).toHaveAttribute('href', '/rca');
  });

  it('expanded (UX audit B-1): the two overviews are named apart, long labels wrap with the full name as title', async () => {
    window.localStorage.clear();
    renderAt('/planning/plans/p1');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    expect(within(nav).getByRole('link', { name: 'Downtime overview', hidden: true })).toHaveAttribute('href', '/downtime');
    expect(within(nav).getByRole('link', { name: 'PLA overview', hidden: true })).toHaveAttribute('href', '/pla-analytics');
    expect(within(nav).queryByRole('link', { name: 'Overview', hidden: true })).toBeNull();
    // label in name (WCAG 2.5.3): a short label keeps the fuller name
    expect(within(nav).getByRole('link', { name: 'PLA trends', hidden: true })).toHaveTextContent('Trends');
    const plans = within(nav).getByRole('link', { name: 'Plans' });
    expect(plans).toHaveAttribute('aria-current', 'page');
    expect(plans).toHaveAttribute('title', 'Plans');
    expect(plans.querySelector('span')).toHaveClass('line-clamp-2');
    expect(plans.querySelector('span')).not.toHaveClass('truncate');
  });

  it('PLA lists "Period accounting" (UX audit B-5), a plain link resolved by its own route', async () => {
    window.localStorage.clear();
    renderAt('/pla-analytics/oee?units=u1');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    const pla = within(nav).getByRole('button', { name: 'Production loss analysis (PLA)' });
    const list = document.getElementById(pla.getAttribute('aria-controls') ?? '');
    expect(within(list as HTMLElement).getByRole('link', { name: 'Period accounting' })).toHaveAttribute('href', '/period-accounting');
  });

  it('collapsed rail: every link has an accessible name, the toggle is "Expand sidebar"', () => {
    window.localStorage.clear();
    renderAt('/rca-knowledge-base');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    expect(within(nav).getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Knowledge base' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'RCA analysis' })).not.toHaveAttribute('aria-current');
    expect(within(nav).queryByRole('link', { name: 'Connectivity' })).toBeNull();
  });

  it('expanded: sections are disclosures; a closed section keeps its links in the DOM', async () => {
    window.localStorage.clear();
    renderAt('/dashboard');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    expect(within(nav).getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument();
    const reliability = within(nav).getByRole('button', { name: 'Asset reliability' });
    expect(reliability).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(reliability);
    expect(reliability).toHaveAttribute('aria-expanded', 'true');
    expect(within(nav).getByRole('link', { name: 'Tasks' })).toBeInTheDocument();
    await userEvent.click(reliability);
    expect(reliability).toHaveAttribute('aria-expanded', 'false');
    expect(nav.querySelector('a[href="/tasks"]')).not.toBeNull();
    expect(within(nav).queryByRole('link', { name: 'Tasks' })).toBeNull();
  });

  it('the section holding the current page can be closed and opened again by hand', async () => {
    window.localStorage.clear();
    renderAt('/dashboard');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    const overview = within(nav).getByRole('button', { name: 'Overview' });
    expect(overview).toBeEnabled();
    expect(overview).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(overview);
    expect(overview).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById(overview.getAttribute('aria-controls') ?? '')).not.toBeVisible();
    await userEvent.click(overview);
    expect(overview).toHaveAttribute('aria-expanded', 'true');
  });

  it('accordion: on first load only the current section is open; moving to another section opens it and closes the previous', async () => {
    window.localStorage.clear();
    renderAt('/pla-analytics/oee');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    const section = (name: string) => within(nav).getByRole('button', { name });
    expect(section('Production loss analysis (PLA)')).toHaveAttribute('aria-expanded', 'true');
    expect(section('Downtime analysis')).toHaveAttribute('aria-expanded', 'false');
    // a section opened by hand stays open until the current section changes
    await userEvent.click(section('Downtime analysis'));
    expect(section('Downtime analysis')).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(within(nav).getByRole('link', { name: 'Stops & timeline' }));
    expect(section('Downtime analysis')).toHaveAttribute('aria-expanded', 'true');
    expect(section('Production loss analysis (PLA)')).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(section('Overview'));
    await userEvent.click(within(nav).getByRole('link', { name: 'Dashboard' }));
    expect(section('Overview')).toHaveAttribute('aria-expanded', 'true');
    expect(section('Downtime analysis')).toHaveAttribute('aria-expanded', 'false');
  });

  it('sections are listed Overview, Daily operations, PLA, Downtime analysis, Asset reliability, ...', async () => {
    window.localStorage.clear();
    renderAt('/dashboard');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    const sections = within(nav).getAllByRole('button').filter((button) => button.hasAttribute('aria-controls')).map((button) => button.textContent);
    expect(sections.slice(0, 5)).toEqual(['Overview', 'Daily operations', 'Production loss analysis (PLA)', 'Downtime analysis', 'Asset reliability']);
  });

  it('an open section heading stays neutral: the selected item already marks the page (each fact once)', async () => {
    window.localStorage.clear();
    renderAt('/downtime/causes');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    const downtime = within(nav).getByRole('button', { name: 'Downtime analysis' });
    expect(downtime).toHaveAttribute('aria-expanded', 'true');
    expect(downtime).toHaveClass('text-muted-foreground');
    expect(downtime).not.toHaveClass('bg-sidebar-active-bg');
    expect(downtime).not.toHaveClass('text-primary');
  });

  it('a closed section heading that holds the current page shows it in the primary colour; other headings do not', async () => {
    window.localStorage.clear();
    renderAt('/dashboard');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    const overview = within(nav).getByRole('button', { name: 'Overview' });
    await userEvent.click(overview);
    expect(overview).toHaveAttribute('aria-expanded', 'false');
    expect(overview).toHaveClass('text-primary');
    expect(within(nav).getByRole('button', { name: 'Downtime analysis' })).not.toHaveClass('text-primary');
  });

  it('the rail scrolls the current page into view', () => {
    window.localStorage.clear();
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    renderAt('/tasks');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    const current = within(nav).getByRole('link', { name: 'Tasks' });
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(current);
  });

  it('collapse button sits after the menu list', async () => {
    window.localStorage.clear();
    renderAt('/dashboard');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    const lists = nav.querySelectorAll(':scope > ul');
    const button = within(nav).getByRole('button', { name: 'Collapse sidebar' });
    expect(lists[lists.length - 1].compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('expanded links show labels without icons', async () => {
    window.localStorage.clear();
    renderAt('/dashboard');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    const link = within(nav).getByRole('link', { name: 'Dashboard' });
    expect(link).toHaveTextContent('Dashboard');
    expect(link.querySelector('svg')).toBeNull();
  });

  it('collapsed rail keeps every link named', async () => {
    window.localStorage.clear();
    renderAt('/dashboard');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    await userEvent.click(within(nav).getByRole('button', { name: 'Collapse sidebar' }));
    const links = Array.from(nav.querySelectorAll('ul a'));
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute('aria-label')).toBeTruthy();
      expect(link.querySelector('svg')).not.toBeNull();
    }
  });

  it('active link uses the sidebar active tokens', async () => {
    window.localStorage.clear();
    renderAt('/dashboard');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    const active = nav.querySelector('a[aria-current="page"]');
    expect(active).toHaveClass('bg-sidebar-active-bg', 'text-sidebar-active-fg');
  });

  it('UI review 57.1 / 58.2: on a nested page only its own entry is current, and that one is scrolled into view', () => {
    window.localStorage.clear();
    acting.roles = ['SuperAdmin'];
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      for (const [path, name] of [['/connectivity/source-status', 'Source status rules'], ['/connectivity/source-authority', 'Source priority']] as const) {
        const view = renderAt(path);
        const nav = screen.getByRole('navigation', { name: 'Main menu' });
        const current = nav.querySelectorAll('a[aria-current="page"]');
        expect(current).toHaveLength(1);
        expect(current[0]).toBe(within(nav).getByRole('link', { name }));
        expect(within(nav).getByRole('link', { name: 'Connectivity' })).not.toHaveAttribute('aria-current');
        expect(scrollIntoView.mock.contexts.at(-1)).toBe(current[0]);
        view.unmount();
      }
    } finally {
      acting.roles = ['manager_approver', 'Manager'];
    }
  });

  it('UI review 57.1: every sidebar path, and every path under another entry, marks exactly the one entry the menu highlights', () => {
    window.localStorage.clear();
    acting.roles = ['SuperAdmin'];
    // each entry's own path, a page under it, and the pages it claims (`activeAlso`): /planning/calendars sits under Plans
    const paths = NAVIGATION_ITEMS.flatMap((item) => [item.href, `${item.href}/x`, ...(item.activeAlso ?? []).map((prefix) => (prefix.endsWith('/') ? `${prefix}x` : prefix))]);
    try {
      for (const path of [...new Set(paths)]) {
        const view = renderAt(path);
        const nav = screen.getByRole('navigation', { name: 'Main menu' });
        const hrefOf = (link: Element) => link.getAttribute('href')?.split('?')[0];
        const shown = new Set(Array.from(nav.querySelectorAll('ul a')).map(hrefOf));
        const expected = activeNavItem(NAVIGATION_ITEMS.filter((item) => shown.has(item.href)), path);
        const current = Array.from(nav.querySelectorAll('a[aria-current="page"]')).map(hrefOf);
        expect({ path, current }).toEqual({ path, current: expected ? [expected.href] : [] });
        view.unmount();
      }
    } finally {
      acting.roles = ['manager_approver', 'Manager'];
    }
  });

  it('the approvals link names the pending count but shows no number: the header icon shows it once', async () => {
    window.localStorage.clear();
    inbox.items = [{}, {}, {}];
    renderAt('/dashboard');
    const nav = screen.getByRole('navigation', { name: 'Main menu' });
    await userEvent.click(within(nav).getByRole('button', { name: 'Expand sidebar' }));
    expect(within(nav).getByRole('link', { name: 'Pending approvals, 3 pending' })).not.toHaveTextContent(/\d/);
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).not.toHaveTextContent(/\d/);
    inbox.items = [];
    renderAt('/dashboard');
    expect(screen.getAllByRole('link', { name: 'Pending approvals' })).toHaveLength(1);
  });
});
