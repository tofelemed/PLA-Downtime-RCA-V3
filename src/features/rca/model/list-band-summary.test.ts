import { describe, expect, it } from 'vitest';
import { DEFAULT_ACTION_FILTERS } from './action-queue-filters';
import { EMPTY_CASE_FILTERS } from './case-filters';
import { actionFilterSummary, caseFilterSummary, causeSummaryText, unitSummary } from './list-band-summary';

const unitName = (id: string | null) => (id === 'u1' ? 'HDPE Extruder 1' : 'Unknown unit');

/** Page 18 rulings 3–5: what each band is set to, in its options' own words (the phone button reads it). */
describe('band summaries of the RCA list', () => {
  it('Investigations: the four selects at their defaults', () => {
    expect(caseFilterSummary(EMPTY_CASE_FILTERS)).toBe('All statuses · All priorities · Any target date · Open and closed');
  });

  it('Investigations: set filters read their option, the cause comes last', () => {
    const filters = { ...EMPTY_CASE_FILTERS, status: 'Closure Review', priority: 'High', due: 'overdue', open: 'true', causeCodeId: '22222222-2222-4222-8222-222222222222' };
    expect(caseFilterSummary(filters, 'Cause: MECH-GEARBOX')).toBe('Closure review · High · Overdue · Open only · Cause: MECH-GEARBOX');
    expect(caseFilterSummary({ ...EMPTY_CASE_FILTERS, due: 'on-time', open: 'false' })).toBe('All statuses · All priorities · Not overdue · Closed only');
  });

  it('Investigations: no cause words without a cause filter', () => {
    expect(caseFilterSummary(EMPTY_CASE_FILTERS, 'Cause: MECH-GEARBOX')).toBe('All statuses · All priorities · Any target date · Open and closed');
  });

  it('the cause words: the code once read, a placeholder while it loads, the chip words when it failed', () => {
    expect(causeSummaryText({ code: 'MECH-GEARBOX' }, false)).toBe('Cause: MECH-GEARBOX');
    expect(causeSummaryText(undefined, false)).toBe('Cause: …');
    expect(causeSummaryText(undefined, true)).toBe('Cause: a cause code of the library');
  });

  it('Actions: Mine, the unit and the status, and Overdue when ticked', () => {
    expect(actionFilterSummary(DEFAULT_ACTION_FILTERS, unitName)).toBe('Mine · All units · All statuses');
    expect(actionFilterSummary({ mine: false, overdue: true, status: 'in_progress', unitId: 'u1' }, unitName)).toBe('HDPE Extruder 1 · In progress · Overdue');
    expect(actionFilterSummary({ ...DEFAULT_ACTION_FILTERS, effectivenessPending: true }, unitName)).toBe('Mine · All units · All statuses · Effectiveness pending');
  });

  it('a unit band reads "All units" or the unit name', () => {
    expect(unitSummary('all', unitName)).toBe('All units');
    expect(unitSummary('u1', unitName)).toBe('HDPE Extruder 1');
  });
});
