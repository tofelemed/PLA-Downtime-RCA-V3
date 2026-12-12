import { describe, expect, it } from 'vitest';
import { DEFAULT_VIEW, defaultViewFor, reportTypesFor, REPORT_TYPES } from './report-catalog';

describe('page 40 report catalog (Asks 2, 3)', () => {
  it('opens on Daily production; an operator on the Shift handover', () => {
    expect(DEFAULT_VIEW).toBe('daily');
    expect(defaultViewFor(true)).toBe('daily');
    expect(defaultViewFor(false)).toBe('shift');
  });

  it('offers operators the Shift handover alone, every type to analysis roles', () => {
    expect(reportTypesFor(true)).toBe(REPORT_TYPES);
    expect(reportTypesFor(false)).toEqual([{ key: 'downtime', label: 'Downtime', views: ['shift'] }]);
  });
});
