import { describe, expect, it } from 'vitest';
import type { CodeView } from '@/api/v2/types/codes-admin';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { incompleteNotice, noticeLines, reasonNotices } from './causes-notices';
import { reasonParts } from './reason-parts';

const response = (ratio: number, missing: number) => ({
  data: { calculationRunIds: ['run-1'] }, calculationRunId: null, policyVersion: null, scope: { tenantId: 'tenant-a' }, asOf: '2026-11-10T00:00:00.000Z',
  coverage: { from: '2026-10-11T00:00:00.000Z', to: '2026-11-10T00:00:00.000Z', ratio }, dataQuality: { missingCount: missing, provisionalCount: 0 }, isProvisional: true,
});

const POLY1 = { kind: 'upstream_starvation' as const, unitId: 'u-poly1', unitCode: 'POLY1', ongoing: false };
const group = (key: string | null, origin: typeof POLY1 | null = null): DowntimeGroupView => ({ key, label: key ? `${key.toUpperCase()} label` : null, origin, value: '60', share: '1', cumulativeShare: '1', periods: 1 });

describe('Causes & Pareto notices: one "!" per card, one hover line each (owner 13 Dec 2026)', () => {
  it('incomplete totals, with the calendar-basis clause by default and none on request', () => {
    expect(incompleteNotice({ response: response(1, 0), approvedOnly: false })).toBeNull();
    const line = incompleteNotice({ response: response(0.98, 1), approvedOnly: false });
    expect(line).toMatch(/^Totals are incomplete: 98 % of periods calculated \(1 period not calculated yet\)/);
    expect(line).toContain('calendar basis in the Downtime summary');
    expect(incompleteNotice({ response: response(0.98, 1), approvedOnly: false, extra: null })).not.toContain('calendar basis');
  });

  it('the reason card adds the product basis and each starvation origin, in that order', () => {
    const lines = reasonNotices({ response: response(1, 0), approvedOnly: false, productBasis: 'period', groups: [group('r1'), group(null, POLY1)] });
    expect(lines).toEqual(['Durations count whole periods that ran the selected product.', expect.stringMatching(/^POLY1's stop durations can exceed the seconds charged here.*\.$/)]);
    expect(reasonNotices({ response: undefined, approvedOnly: false, productBasis: null, groups: [group('r1')] })).toEqual([]);
  });

  it('drops empty lines', () => {
    expect(noticeLines([null, 'a', undefined, '', 'b'])).toEqual(['a', 'b']);
  });
});

const code = (id: string, codeText: string, name: string, active = true) => ({ id, code: codeText, name, active }) as CodeView;

describe('reason parts: the name and the code apart (owner 13 Dec 2026: one value per cell)', () => {
  const codes = [code('speed', 'SPEED-LOSS', 'Reduced extrusion rate'), code('old', 'OLD', 'Old reason', false), code('same', 'Grade', 'grade')];

  it('a library code: its name (retired marked) and its code; a code that repeats the name is not shown', () => {
    expect(reasonParts(group('speed'), codes)).toEqual({ name: 'Reduced extrusion rate', code: 'SPEED-LOSS' });
    expect(reasonParts(group('old'), codes)).toEqual({ name: 'Old reason (retired)', code: 'OLD' });
    expect(reasonParts(group('same'), codes)).toEqual({ name: 'grade', code: null });
  });

  it('"Not coded", a derived starvation row and a code the library lacks have no code', () => {
    expect(reasonParts(group(null), codes)).toEqual({ name: 'Not coded', code: null });
    expect(reasonParts(group(null, POLY1), codes)).toEqual({ name: 'Starved by upstream (derived) — POLY1', code: null });
    expect(reasonParts(group('gone'), codes)).toEqual({ name: 'GONE label', code: null });
  });
});
