import { describe, expect, it } from 'vitest';
import { PLA_PAGES, type PlaView } from '@/features/analysis-navigation/analysis-pages';
import { DECLARED_NOT_AVAILABLE, declaredNotAvailable, declaredPagesFor, isCapacityBasedPage, waitsForAccountingMode } from './model/declared-access';

describe('PLA pages in declared mode', () => {
  it('hides OEE and Capacity gap from the menu and keeps the rest', () => {
    const keys = declaredPagesFor(PLA_PAGES, true).map((page) => page.key);
    expect(keys).not.toContain('oee');
    expect(keys).not.toContain('capacity');
    expect(keys).toEqual(expect.arrayContaining(['overview', 'losses', 'trends', 'reconciliation', 'valuation']));
  });

  it('keeps the page the user is on, in its place, so its tab shows selected (owner D16, UI review 5.2 and 8.5)', () => {
    expect(declaredPagesFor(PLA_PAGES, true, 'oee').map((page) => page.key)).toEqual(['overview', 'statement', 'losses', 'trends', 'oee', 'reconciliation', 'valuation']);
    expect(declaredPagesFor(PLA_PAGES, true, 'capacity').map((page) => page.key).at(-1)).toBe('capacity');
    expect(declaredPagesFor(PLA_PAGES, true, 'losses').map((page) => page.key)).not.toContain('oee');
  });

  it('offers every page in computed mode', () => {
    expect(declaredPagesFor(PLA_PAGES, false)).toHaveLength(PLA_PAGES.length);
  });

  it('names the capacity-based pages and the note', () => {
    expect(isCapacityBasedPage('oee')).toBe(true);
    expect(isCapacityBasedPage('losses')).toBe(false);
    expect(DECLARED_NOT_AVAILABLE).toBe('Not available: this plant declares its losses, so capacity figures are not computed');
  });

  it('words the note per scope: one declared unit, else the plant (P4 follow-up 5)', () => {
    expect(declaredNotAvailable(true)).toBe('Not available: this unit declares its losses, so capacity figures are not computed');
    expect(declaredNotAvailable(false)).toBe(DECLARED_NOT_AVAILABLE);
  });

  it('the pages whose content depends on the accounting mode wait for it (page 4 ruling 2, page 5 ruling 14)', () => {
    expect(['oee', 'capacity', 'trends'].every((view) => waitsForAccountingMode(view as PlaView))).toBe(true);
    expect(['overview', 'statement', 'losses', 'reconciliation', 'valuation'].some((view) => waitsForAccountingMode(view as PlaView))).toBe(false);
  });
});
