import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const reconciliation = vi.fn();
vi.mock('@/api/v2/queries/period-overview', () => ({ useReconciliation: (...args: unknown[]) => reconciliation(...args) }));

const { DeclaredPeriodNote } = await import('./declared-period-note');

const TEXT = 'the statement takes its actual from the production loss event, not from the measured actuals this disposition reclassifies.';

function show() {
  return render(<DeclaredPeriodNote periodId="p1" view="current" text={TEXT} testId="disposition-declared-note" />);
}

describe('DeclaredPeriodNote (pages 11 and 12: a declared period’s statement takes its actual from the event)', () => {
  beforeEach(() => reconciliation.mockReset());

  it('says so on a declared period, in the page’s words, with the warning glyph', () => {
    reconciliation.mockReturnValue({ data: { lossBasis: 'declared' } });
    show();
    const note = screen.getByTestId('disposition-declared-note');
    expect(reconciliation).toHaveBeenCalledWith('p1', 'current');
    expect(note).toHaveAttribute('role', 'status');
    expect(note.textContent).toBe(`Declared basis: ${TEXT}`);
    expect(note.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('says nothing on a computed period, while the read loads or after it failed', () => {
    for (const result of [{ data: { lossBasis: 'computed' } }, { data: undefined, isLoading: true }, { data: undefined, isError: true }]) {
      reconciliation.mockReturnValue(result);
      const view = show();
      expect(screen.queryByTestId('disposition-declared-note')).toBeNull();
      view.unmount();
    }
  });
});
