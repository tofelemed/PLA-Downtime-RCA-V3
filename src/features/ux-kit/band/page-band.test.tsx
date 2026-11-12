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
