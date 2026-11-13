import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { PeriodDetailView } from '@/api/v2/types/periods';
import type { PeriodContextBandProps } from './period-context-band';

vi.mock('@/features/ux-kit/labels', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/ux-kit/labels')>()),
  useUnitNames: () => ({ isLoading: false, nameOf: (id: string | null | undefined) => (id === 'u1' ? 'HDPE Extruder 1' : 'Unknown unit') }),
}));

const { PeriodContextBand } = await import('./period-context-band');

/** Isolated component-test data: the 29 Oct day period of HDPE Extruder 1. */
const DETAIL = { id: 'p1', unitId: 'u1', localDate: '2026-10-29', shiftName: 'Day', utcStart: '2026-10-28T20:30:00.000Z', utcEnd: '2026-10-29T20:30:00.000Z', slices: [] } as unknown as PeriodDetailView;
const BACK = '/plans/plan1/periods/p1/actuals?keep=scope';
const ENTRY = { listSearch: '/events/e1' };

function Where() {
  const location = useLocation();
  return <output data-testid="where" data-state={JSON.stringify(location.state ?? null)}>{location.pathname + location.search}</output>;
}

function show(props: Partial<PeriodContextBandProps>) {
  return render(
    <MemoryRouter initialEntries={['/form']}>
      <Routes>
        <Route path="/form" element={<PeriodContextBand detail={DETAIL} loading={false} exit={null} {...props} />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

const band = () => screen.getByRole('group', { name: 'Period' });

describe('PeriodContextBand (pages 11 and 12: the period a form belongs to)', () => {
  it('states the period once, read-only, with its unit; no selector and no exit while the form is shown', () => {
    show({});
    const period = within(band()).getByRole('textbox', { name: 'Period' });
    expect(period).toHaveTextContent('29 Oct · Day');
    expect(period).toHaveAttribute('aria-readonly', 'true');
    expect(within(band()).getByText('HDPE Extruder 1')).toBeInTheDocument();
    expect(within(band()).queryByRole('combobox')).toBeNull();
    expect(within(band()).queryByRole('link')).toBeNull();
    expect(band()).not.toHaveAttribute('data-testid');
    expect(period).not.toHaveAttribute('data-testid');
  });

  it('takes the page’s test ids when given', () => {
    show({ testId: 'disposition-band', periodTestId: 'disposition-period' });
    expect(band()).toHaveAttribute('data-testid', 'disposition-band');
    expect(within(band()).getByTestId('disposition-period')).toHaveTextContent('29 Oct · Day');
  });

  it('shows a labelled skeleton while the period loads', () => {
    show({ detail: undefined, loading: true });
    expect(within(band()).getByRole('status')).toHaveAccessibleName('Loading the period');
    expect(within(band()).queryByRole('textbox')).toBeNull();
  });

  it('ends with the outlined way back and its glyph, carrying the navigation state', () => {
    show({ exit: { to: BACK, label: 'Actuals & quality', state: ENTRY } });
    const exit = within(band()).getByRole('link', { name: 'Actuals & quality' });
    expect(exit).toHaveAttribute('href', BACK);
    expect(exit.className).toMatch(/\bborder\b/);
    expect(exit.querySelector('[data-exit-glyph]')).toHaveAttribute('aria-hidden', 'true');
    fireEvent.click(exit);
    expect(screen.getByTestId('where')).toHaveTextContent(BACK);
    expect(JSON.parse(screen.getByTestId('where').getAttribute('data-state') ?? 'null')).toEqual(ENTRY);
  });
});
