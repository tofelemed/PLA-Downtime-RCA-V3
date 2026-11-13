import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageBand } from './page-band';
import { PageFootStrip } from './page-foot-strip';

/** Owner page pattern (11 Nov 2026): a band card at the top with the page's controls and its exits at the far end; a foot strip with the selected item once and the forward link. */
describe('page band and foot strip', () => {
  it('the band is one named card: controls first, the far-end slot last', () => {
    render(
      <PageBand label="Analytics scope" testId="band" end={<button type="button">Export</button>}>
        <span>Units</span>
      </PageBand>,
    );
    const band = screen.getByRole('group', { name: 'Analytics scope' });
    expect(band).toHaveClass('rounded-lg', 'border', 'bg-card');
    const end = screen.getByRole('button', { name: 'Export' });
    expect(screen.getByText('Units').compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(end.parentElement).toHaveClass('ms-auto');
  });

  it('the foot strip states the item once and links forward as "Next: X →"', () => {
    render(
      <MemoryRouter>
        <PageFootStrip summary="12 Oct – 11 Nov 2026" next={{ to: '/pla-analytics/statement?units=u1', label: 'Accounting statement' }} />
      </MemoryRouter>,
    );
    expect(screen.getByText('12 Oct – 11 Nov 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Next: Accounting statement →' })).toHaveAttribute('href', '/pla-analytics/statement?units=u1');
  });

  it('the foot strip without a next page shows the summary only', () => {
    render(
      <MemoryRouter>
        <PageFootStrip summary="12 Oct – 11 Nov 2026" />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('link')).toBeNull();
  });
});

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

const band = (summary?: string) => (
  <PageBand label="Analytics scope" testId="band" summary={summary} end={<a href="/reports">Reports</a>}>
    <select aria-label="Units" data-testid="filter-units"><option>All units</option></select>
    <select aria-label="Window" data-testid="pla-window"><option>Last 30 days</option></select>
  </PageBand>
);

/** UI review X2 (owner D15/D16): below 640 px the band folds into one summary button that opens its controls in a sheet. */
describe('page band on a phone (UI review X2)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('below 640 px it is one button reading the summary; the controls wait in a sheet', () => {
    viewport(390);
    render(band('All units · Last 30 days · Include drafts'));
    const group = screen.getByRole('group', { name: 'Analytics scope' });
    const summary = within(group).getByRole('button', { name: 'Analytics scope: All units · Last 30 days · Include drafts' });
    expect(summary).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByTestId('filter-units')).toBeNull();
  });

  it('the sheet holds every control and the far-end links in their order; focus moves into it and Escape closes it', async () => {
    viewport(390);
    const user = userEvent.setup();
    render(band('All units · Last 30 days'));
    await user.click(screen.getByRole('button', { name: /^Analytics scope: / }));
    const sheet = screen.getByRole('dialog', { name: 'Analytics scope' });
    const units = within(sheet).getByTestId('filter-units');
    const windowField = within(sheet).getByTestId('pla-window');
    const exit = within(sheet).getByRole('link', { name: 'Reports' });
    expect(units.compareDocumentPosition(windowField) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(windowField.compareDocumentPosition(exit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(sheet.contains(document.activeElement)).toBe(true);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('from 640 px, and on any band without a summary, nothing folds', () => {
    viewport(640);
    const { unmount } = render(band('All units · Last 30 days'));
    expect(screen.getByTestId('filter-units')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Analytics scope: / })).toBeNull();
    unmount();
    viewport(390);
    render(band());
    expect(screen.getByTestId('filter-units')).toBeInTheDocument();
  });
});

const twoLine = () => (
  <PageBand
    label="Plan"
    testId="band"
    end={<a href="/planning">All plans</a>}
    second={{ label: 'Filters', summary: 'All workflow states · Current revision', content: <select aria-label="Workflow state" id="gridWorkflow"><option>All workflow states</option></select>, note: <p data-testid="note">Outside the plan</p> }}
  >
    <input aria-label="Plan" />
  </PageBand>
);

/** UI review X18: an object page's band has two planned lines — the object with its exits, then the page's own filters. */
describe('page band with a second line (UI review X18)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('line 1 holds the object and the far-end slot; line 2 the filters; the note is the last line', () => {
    viewport(1440);
    render(twoLine());
    const group = screen.getByRole('group', { name: 'Plan' });
    const lineOne = group.querySelector('[data-band-line="1"]') as HTMLElement;
    const lineTwo = within(group).getByRole('group', { name: 'Filters' });
    expect(lineOne).toContainElement(screen.getByRole('textbox', { name: 'Plan' }));
    expect(lineOne).toContainElement(screen.getByRole('link', { name: 'All plans' }));
    expect(lineTwo).toContainElement(screen.getByRole('combobox', { name: 'Workflow state' }));
    expect(lineOne.compareDocumentPosition(lineTwo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(group.lastElementChild).toBe(screen.getByTestId('note'));
    for (const line of [lineOne, lineTwo]) expect(line).toHaveClass('flex', 'items-center');
  });

  it('below 640 px line 1 stays; line 2 is one button reading the filters that opens them in a sheet; the note stays', async () => {
    viewport(390);
    render(twoLine());
    const group = screen.getByRole('group', { name: 'Plan' });
    expect(within(group).getByRole('textbox', { name: 'Plan' })).toBeInTheDocument();
    expect(within(group).getByRole('link', { name: 'All plans' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Workflow state' })).toBeNull();
    expect(screen.getByTestId('note')).toBeInTheDocument();
    await userEvent.click(within(group).getByRole('button', { name: 'Filters: All workflow states · Current revision' }));
    expect(within(screen.getByRole('dialog', { name: 'Filters' })).getByRole('combobox', { name: 'Workflow state' })).toBeInTheDocument();
  });

  it('a second line without content (its object still loading) is left out, the band keeping its element', () => {
    viewport(1440);
    const { rerender } = render(
      <PageBand label="Plan" second={{ label: 'Filters', summary: '', content: null }}>
        <input aria-label="Plan" />
      </PageBand>,
    );
    const group = screen.getByRole('group', { name: 'Plan' });
    expect(within(group).queryByRole('group', { name: 'Filters' })).toBeNull();
    rerender(twoLine());
    expect(screen.getByRole('group', { name: 'Plan' })).toBe(group);
  });
});

/** Batch B1 check: a text link at the band's end sat 8 px below the controls' middle line at 1440. */
describe('page band end slot', () => {
  it('is as tall as the controls and centres its content on their row', () => {
    render(
      <PageBand label="Capacity gap scope" end={<a href="/reports">Reports &amp; exports</a>}>
        <select aria-label="Units"><option>All units</option></select>
      </PageBand>,
    );
    expect(screen.getByRole('link', { name: 'Reports & exports' }).parentElement).toHaveClass('min-h-9', 'items-center', 'ms-auto');
  });
});

/** Page 13 F1: a scope band with two lines and a summary folds whole below 640 px, as the PLA band (opt-in: both props). */
describe('page band: two lines with a summary', () => {
  afterEach(() => vi.unstubAllGlobals());
  const twoLines = (
    <PageBand label="Downtime scope" testId="band" summary="All units · Last 30 days · Include drafts" end={<button type="button">Export</button>} second={{ label: 'Filters', summary: 'All products', content: <select aria-label="Schedule class" data-testid="class"><option>All classes</option></select> }}>
      <select aria-label="Units" data-testid="filter-units"><option>All units</option></select>
    </PageBand>
  );

  it('below 640 px: one button; line 1, line 2 and the far end wait in the sheet in that order', async () => {
    viewport(390);
    const user = userEvent.setup();
    render(twoLines);
    const group = screen.getByRole('group', { name: 'Downtime scope' });
    expect(within(group).getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByTestId('filter-units')).toBeNull();
    expect(screen.queryByTestId('class')).toBeNull();
    await user.click(within(group).getByRole('button', { name: 'Downtime scope: All units · Last 30 days · Include drafts' }));
    const sheet = screen.getByRole('dialog', { name: 'Downtime scope' });
    const units = within(sheet).getByTestId('filter-units');
    const schedule = within(sheet).getByTestId('class');
    const exporter = within(sheet).getByRole('button', { name: 'Export' });
    expect(units.compareDocumentPosition(schedule) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(schedule.compareDocumentPosition(exporter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('from 640 px: the two lines', () => {
    viewport(1440);
    render(twoLines);
    const group = screen.getByRole('group', { name: 'Downtime scope' });
    expect(group.querySelector('[data-band-line="1"]')).toContainElement(screen.getByTestId('filter-units'));
    expect(within(group).getByRole('group', { name: 'Filters' })).toContainElement(screen.getByTestId('class'));
  });
});
