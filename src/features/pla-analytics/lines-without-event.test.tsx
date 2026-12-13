import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { LinesWithoutEventView } from '@/api/v2/types/pla-analytics';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', units: [], unitName: (id: string) => `Unit ${id}` }) }));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canViewAnalysis: true }) }));

const LINES: LinesWithoutEventView = {
  ledger: 'plan',
  kinds: ['performance'],
  total: 1,
  items: [
    {
      lineId: 'l1', origin: 'approved', periodId: 'p-a', planId: 'plan-1', unitId: 'u1', localDate: '2026-10-17', shiftName: 'A', periodStart: '2026-10-17T02:30:00.000Z',
      kind: 'performance', quantity: '4', uom: 't', reasonCodeId: 'r9', reasonLabel: 'SPEED-LOSS Reduced extrusion rate',
      reason: 'Observed rate deficit after the 09:00 restart', comment: null, evidenceType: 'log', evidenceRef: 'shift log',
    },
  ],
};
let asked: unknown[] = [];
let shown: LinesWithoutEventView = LINES;
vi.mock('@/api/v2/queries/pla-analytics', async (original) => ({
  ...await original<typeof import('@/api/v2/queries/pla-analytics')>(),
  useLinesWithoutEvent: (query: unknown) => {
    asked.push(query);
    return { data: query ? { data: shown } : undefined };
  },
}));

const { parseScope } = await import('./model/analytics-scope');
const { lineEvidenceText, linesWithoutEventQuery } = await import('./model/lines-without-event');
const { LinesWithoutEvent } = await import('./tabs/lines-without-event');

const scopeOf = (oee: string) => parseScope(new URLSearchParams(`from=2026-10-17T02:30:00.000Z&to=2026-10-18T02:30:00.000Z&oee=${oee}`), 0);

describe('QA PLA M3 re-test: the Performance drill of a manual line', () => {
  it('asks for the eventless lines of the component (plan ledger); quality goes to dispositions instead', () => {
    const performance = scopeOf('performance');
    expect(performance.eventOee).toBe('performance');
    expect(linesWithoutEventQuery(performance)).toMatchObject({ ledger: 'plan', kinds: ['performance'] });
    expect(linesWithoutEventQuery(scopeOf('quality'))).toBeNull();
    expect(linesWithoutEventQuery(scopeOf('all'))?.kinds).toEqual(['availability', 'performance']);
  });

  it('shows the manual line with its reason, evidence and a link to its period instead of an empty list', () => {
    asked = [];
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <LinesWithoutEvent scope={scopeOf('performance')} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const section = screen.getByTestId('lines-without-event');
    expect(section).toHaveTextContent('SPEED-LOSS Reduced extrusion rate');
    expect(section).toHaveTextContent('4 t');
    expect(section).toHaveTextContent('Observed rate deficit after the 09:00 restart · Log: shift log');
    // a titled report card with its count; no "?" (owner P01 D4: no formula on this card) and no paragraph
    expect(within(section).getByRole('heading', { level: 2 })).toHaveTextContent('Loss lines with no event (1)');
    expect(within(section).queryByRole('button', { name: /^About this card: / })).toBeNull();
    // owner P01: the row opens its period (pointer), the period is plain table text
    expect(screen.getByTestId('line-without-event-period').closest('tr')).toHaveClass('cursor-pointer');
    expect(screen.getByTestId('line-without-event-period').className).not.toMatch(/underline|text-primary/);
    expect(section).not.toHaveTextContent('explain no stop or event');
    expect(screen.getByTestId('line-without-event-period')).toHaveAttribute('href', '/plans/plan-1/periods/p-a');
    // the plant short date (page 6 ruling 12, shared periodLabel)
    expect(screen.getByTestId('line-without-event-period')).toHaveTextContent(/^17 Oct A · 06:00$/);
  });

  it('a window across a new year writes the year in the period', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <LinesWithoutEvent scope={parseScope(new URLSearchParams('from=2025-12-20T02:30:00.000Z&to=2026-10-18T02:30:00.000Z&oee=performance'), 0)} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByTestId('line-without-event-period')).toHaveTextContent(/^17 Oct 2026 A · 06:00$/);
  });

  it('evidence words: reason, comment and cited record; a calculated line says it has no cause event', () => {
    expect(lineEvidenceText({ reason: null, comment: null, evidenceType: null, evidenceRef: null, origin: 'run' })).toBe('Calculated line without a cause event');
    expect(lineEvidenceText({ reason: 'r', comment: 'r', evidenceType: null, evidenceRef: 'WO-1', origin: 'approved' })).toBe('r · WO-1');
    expect(lineEvidenceText({ reason: null, comment: null, evidenceType: null, evidenceRef: null, origin: 'approved' })).toBe('No evidence recorded');
  });

  it('every line on one unit: no Unit column, the unit named once in the title (UI review X6); lines on two units keep the column', () => {
    const renderLines = () =>
      render(
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <LinesWithoutEvent scope={scopeOf('all')} />
          </MemoryRouter>
        </QueryClientProvider>,
      );
    const second = { ...LINES.items[0], lineId: 'l2', periodId: 'p-b' };
    shown = { ...LINES, total: 2, items: [LINES.items[0], second] };
    const { unmount } = renderLines();
    const section = screen.getByTestId('lines-without-event');
    expect(within(section).queryByRole('columnheader', { name: 'Unit' })).toBeNull();
    expect(within(section).getByRole('heading', { level: 2 })).toHaveTextContent(/^Loss lines with no event \(2\) · Unit u1$/);
    unmount();
    shown = { ...LINES, total: 2, items: [LINES.items[0], { ...second, unitId: 'u2' }] };
    renderLines();
    expect(within(screen.getByTestId('lines-without-event')).getByRole('columnheader', { name: 'Unit' })).toBeInTheDocument();
    // UI review 3.8: the unit keeps one line; the evidence takes at most two, the full text in its title and name
    expect(screen.getAllByText('Unit u2')[0].closest('td')).toHaveClass('whitespace-nowrap');
    const evidence = screen.getAllByTestId('line-evidence')[0];
    expect(evidence).toHaveClass('line-clamp-2');
    expect(evidence).toHaveAttribute('title', 'Observed rate deficit after the 09:00 restart · Log: shift log');
    shown = LINES;
  });
});
