import { describe, expect, it } from 'vitest';
import type { CodeView } from '@/api/v2/types/codes-admin';
import { drillCrumbs, drillParamOf, drillSelectionOf, paretoAxisLabel, reasonBarLabel, reasonCodeName, serverLabelTick, subtreeIds } from './reason-drill';

const code = (id: string, parentId: string | null, path: string, active = true) =>
  ({
    id,
    code: id.toUpperCase(),
    name: `Reason ${id}`,
    parentId,
    path,
    active,
  }) as CodeView;

const library = [code('m', null, 'm'), code('p', 'm', 'm/p'), code('old', 'm', 'm/old', false)];

describe('reason drill over the whole library (FE-05)', () => {
  it('lists the events of retired child codes under a drilled group', () => {
    expect(subtreeIds('m', library)).toEqual(['m', 'old', 'p']);
  });

  it('names a retired code on the breadcrumb, marked', () => {
    expect(drillCrumbs(['m', 'old', 'gone'], library).map((c) => c.label)).toEqual([
      'Reason m · M',
      'Reason old · OLD (retired)',
      'Unknown reason',
    ]);
  });
});

describe('listed Pareto bar in the URL (QA audit L15)', () => {
  const group = (key: string | null, label: string | null) => ({ key, label, value: '3600', share: '0.5', cumulativeShare: '0.5', periods: 1 });
  const report = { unit: 's' as const, groups: [group('p', 'Reason p · P'), group(null, null), group('m', 'Reason m · M')] };
  const level = { path: ['m'], codes: library };

  it('restores a leaf bar and the not-coded bar from the URL value', () => {
    expect(drillSelectionOf('p', report, level)).toMatchObject({ reasonId: 'p', label: 'Reason p · P', unit: 's' });
    expect(drillSelectionOf('uncoded', report, level)).toMatchObject({ reasonId: null, label: 'Not coded' });
    expect(drillParamOf({ reasonId: null })).toBe('uncoded');
    expect(drillParamOf({ reasonId: 'p' })).toBe('p');
  });

  it('ignores a value that is no longer a listed bar of this level, or a bar that drills deeper', () => {
    expect(drillSelectionOf('gone', report, level)).toBeNull();
    expect(drillSelectionOf(null, report, level)).toBeNull();
    expect(drillSelectionOf('p', undefined, level)).toBeNull();
    expect(drillSelectionOf('m', report, { path: [], codes: library })).toBeNull();
  });
});

/** Page 15 ruling 12: the reason card names a reason as the library does, so the axis tick shows its code. */
describe('reason names on the reason card', () => {
  const named = (id: string, codeText: string, name: string, active = true) => ({ ...code(id, null, id, active), code: codeText, name }) as CodeView;
  const codes = [named('gear', 'MECH-GEARBOX', 'Gearbox failure'), named('old', 'MECH-OLD', 'Old gearbox', false)];
  const bar = (key: string | null, label: string | null) => ({ key, label, value: '60', share: '0.5', cumulativeShare: '1', periods: 1 });

  it('the library name with the code, marked when retired; the label sent when the library lacks it; "Not coded" for none', () => {
    expect(reasonBarLabel(bar('gear', 'MECH-GEARBOX Gearbox failure'), codes)).toBe('Gearbox failure · MECH-GEARBOX');
    expect(reasonBarLabel(bar('old', 'MECH-OLD Old gearbox'), codes)).toBe('Old gearbox · MECH-OLD (retired)');
    expect(reasonBarLabel(bar('gone', 'GONE Removed code'), codes)).toBe('GONE Removed code');
    expect(reasonBarLabel(bar('gone', null), codes)).toBe('Unknown reason');
    expect(reasonBarLabel(bar(null, null), codes)).toBe('Not coded');
    expect(reasonCodeName(codes[1])).toBe('Old gearbox · MECH-OLD (retired)');
  });

  it('the axis tick shows the code alone', () => {
    expect(paretoAxisLabel(reasonBarLabel(bar('gear', 'MECH-GEARBOX Gearbox failure'), codes))).toBe('MECH-GEARBOX');
    // B5: the label reads "Name · CODE"; the tick keeps the code, without "(retired)"
    expect(paretoAxisLabel('Old gearbox · MECH-OLD (retired)')).toBe('MECH-OLD');
  });

  it("the Dashboard's tick is the code of the server label, cut to 18 characters (UI review 39.5)", () => {
    expect(serverLabelTick('GEARBOX Gearbox failure')).toBe('GEARBOX');
    expect(serverLabelTick('QUALITY-DOWNGRADE-LONG-CODE Downgrade')).toBe('QUALITY-DOWNGRADE…');
    expect(serverLabelTick('SOLO')).toBe('SOLO');
  });

  it('the listed bar from the URL carries the library name', () => {
    const report = { unit: 's' as const, groups: [bar('gear', 'MECH-GEARBOX Gearbox failure')] };
    expect(drillSelectionOf('gear', report, { path: [], codes })).toMatchObject({ reasonId: 'gear', label: 'Gearbox failure · MECH-GEARBOX' });
  });
});
