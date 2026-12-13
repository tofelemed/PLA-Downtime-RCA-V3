import { describe, expect, it } from 'vitest';
import type { KpiAggregateView, ReliabilityRowView } from '@/api/v2/types/reports';
import { mtbfExample, reliabilityHelp } from './reliability-help';

/** The server's sentence of the Phase 0 baseline (`v2/reports/reliability-report.ts`). */
const DEFINITION = 'A failure is a failure work order, or an unplanned stop with a failure code that lasts at least the micro-stop threshold';

const kpi = (metric: string, value: string | null, reason: string | null = null): KpiAggregateView =>
  ({ metric, numerator: value, denominator: null, value, unit: 's', quality: value === null ? 'unavailable' : 'ok', reason, rows: 1, missing: 0 }) as KpiAggregateView;
const row = (unitId: string, exposure: string, failures: string, mtbf: string | null): ReliabilityRowView => ({
  unitId, assetId: null, label: null, exposureSeconds: exposure, failures,
  mtbf: kpi('mtbf', mtbf, mtbf === null ? 'no_failures' : null), mttr: kpi('mttr', '1800'), meanDowntimeToRestore: kpi('mean_downtime_to_restore', '3600'),
});
const NAMES: Readonly<Record<string, string>> = { u1: 'HDPE Extruder 1', u2: 'EXT-Line2' };
const unitName = (id: string) => NAMES[id] ?? id;

const EXAMPLE = 'HDPE Extruder 1 22 h 30 min ÷ 1 = 22 h 30 min';
const linesOf = (definition: string | undefined, example: string | null) => reliabilityHelp({ definition, example }).sections.flatMap((section) => section.lines ?? []).map(String);

describe('Reliability help (owner 13 Dec 2026: the formulas only)', () => {
  it('one section of formulas', () => {
    const help = reliabilityHelp({ definition: DEFINITION, example: EXAMPLE });
    expect(help.eyebrow).toBe('Downtime analysis');
    expect(help.title).toBe('About reliability by unit');
    expect(help.sections.map((section) => section.heading)).toEqual(['Formulas']);
    expect(help.sections[0].text).toBeUndefined();
    expect(help.sections[0].terms).toBeUndefined();
  });

  it('MTBF with one row as shown, the server definition word for word, both repair means side by side', () => {
    const lines = linesOf(DEFINITION, EXAMPLE);
    expect(lines[0]).toBe(`MTBF = Exposure ÷ Failures: ${EXAMPLE}`);
    expect(lines).toContain(`Failures: ${DEFINITION}; repeat stops of one incident count once`);
    expect(lines.some((line) => line.startsWith('Mean active repair time (MTTR) = '))).toBe(true);
    expect(lines.some((line) => line.startsWith('Mean time to restore production = '))).toBe(true);
    expect(lines.join('\n')).toContain('never the mean of their rows');
    expect(lines.join('\n')).not.toMatch(/\b(server|slice|bucket|payload|engine)\b|60 s|IEC|ISO 22400|∞/i);
  });

  it('without an example or a definition yet', () => {
    const lines = linesOf(undefined, null);
    expect(lines[0]).toBe('MTBF = Exposure ÷ Failures');
    expect(lines).toContain('Failures: confirmed functional failures starting in the window; repeat stops of one incident count once');
  });

  it('example', () => {
    const rows = [row('u2', '7200', '0', null), row('u1', '81000', '1', '81000'), row('u1', '3600', '2', '1800')];
    expect(mtbfExample(rows, unitName, 'latin')).toBe(EXAMPLE);
    expect(mtbfExample([row('u2', '7200', '0', null)], unitName, 'latin')).toBeNull();
    expect(mtbfExample([], unitName, 'latin')).toBeNull();
    expect(mtbfExample([row('u1', '81000', '1', '81000')], unitName, 'persian')).toBe('HDPE Extruder 1 ۲۲ h ۳۰ min ÷ ۱ = ۲۲ h ۳۰ min');
  });
});
