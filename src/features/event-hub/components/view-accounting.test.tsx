import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';

const { ViewAccountingLink } = await import('./view-accounting-button');
const { accountingHrefOf } = await import('../model/accounting-link');

const PERIOD = { periodId: 'p-29', utcStart: '2026-10-29T02:30:00.000Z', utcEnd: '2026-10-30T02:30:00.000Z', localDate: '2026-10-29', shiftName: null };
const eventOf = (accountingPeriod: typeof PERIOD | null) =>
  ({ id: 'e-1', unitId: 'u-1', accountingPeriod, states: { physical: 'closed' }, classification: { physicalType: 'downtime' } }) as unknown as ProductionEventView;

const wrap = (node: JSX.Element) => render(<MemoryRouter>{node}</MemoryRouter>);

describe('Task 13: View accounting from the event', () => {
  it('builds the statement URL of the event period: unit, window, focus and the way back', () => {
    const href = accountingHrefOf(eventOf(PERIOD));
    expect(href).toBe('/pla-analytics/statement?from=2026-10-29T02%3A30%3A00.000Z&to=2026-10-30T02%3A30%3A00.000Z&window=dates&units=u-1&focus=p-29&source=event%3Ae-1');
    expect(accountingHrefOf(eventOf(null))).toBeNull();
  });

  it('the band link: a flat exit to the statement for any reader of an event with a period (page 30 ruling 4)', () => {
    wrap(<ViewAccountingLink event={eventOf(PERIOD)} band />);
    const link = screen.getByTestId('view-accounting');
    expect(link).toHaveAttribute('href', accountingHrefOf(eventOf(PERIOD)));
    expect(link).toHaveAccessibleName('View accounting');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(link.className).toContain('text-sm');
  });

  it('the Event Hub row: a clickable badge without the arrow that opens the statement, not the row (owner 13 Dec 2026)', () => {
    let rowOpened = false;
    wrap(
      <div onClick={() => (rowOpened = true)}>
        <ViewAccountingLink event={eventOf(PERIOD)} look="badge" />
      </div>,
    );
    const badge = screen.getByTestId('row-view-accounting');
    expect(badge).toHaveAttribute('href', accountingHrefOf(eventOf(PERIOD)));
    expect(badge).toHaveClass('rounded-full');
    expect(badge.querySelector('[data-exit-glyph]')).toBeNull();
    badge.click();
    expect(rowOpened).toBe(false);
  });

  it('without a period no link shows, in the band or on a list row (Day accounting says why)', () => {
    wrap(
      <>
        <ViewAccountingLink event={eventOf(null)} band />
        <ViewAccountingLink event={eventOf(null)} />
      </>,
    );
    expect(screen.queryByRole('link')).toBeNull();
  });
});
