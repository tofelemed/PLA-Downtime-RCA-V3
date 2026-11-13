import { describe, expect, it } from 'vitest';
import type { KpiAggregateView, ReliabilityRowView } from '@/api/v2/types/reports';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { UNKNOWN_TIME_INFO } from '../components/data-coverage-note';
import { REPAIR_COLUMNS } from './kpi-display';
import { MTBF_TEXT, mtbfExample, reliabilityHelp } from './reliability-help';

const headings = (help: CardHelpContent) => help.sections.map((section) => section.heading);
const textOf = (help: CardHelpContent) =>
  help.sections
    .flatMap((section) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])])
    .filter((part): part is string => typeof part === 'string')
    .join('\n');
const termText = (help: CardHelpContent, term: string) => help.sections.flatMap((section) => section.terms ?? []).find((entry) => entry.term === term)?.text;
const fitLines = (help: CardHelpContent) => help.sections.find((section) => section.heading === 'How the figures fit together')?.lines ?? [];

const SCREEN_WORDS = /\b(server|slice|bucket|payload|engine)\b/i;
/** The server's sentences of the Phase 0 baseline (`v2/reports/reliability-report.ts`). */
const DEFINITION = 'A failure is a failure work order, or an unplanned stop with a failure code that lasts at least the micro-stop threshold';
const MTTR_NOTE = 'MTTR needs active-repair evidence from work orders; until then see the mean time to restore production';
const BASIS = '42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 10 Nov 12:53';

const kpi = (metric: string, value: string | null, reason: string | null = null): KpiAggregateView =>
  ({ metric, numerator: value, denominator: null, value, unit: 's', quality: value === null ? 'unavailable' : 'ok', reason, rows: 1, missing: 0 }) as KpiAggregateView;
const row = (unitId: string, exposure: string, failures: string, mtbf: string | null): ReliabilityRowView => ({
  unitId, assetId: null, label: null, exposureSeconds: exposure, failures,
  mtbf: kpi('mtbf', mtbf, mtbf === null ? 'no_failures' : null), mttr: kpi('mttr', '1800'), meanDowntimeToRestore: kpi('mean_downtime_to_restore', '3600'),
});
const NAMES: Readonly<Record<string, string>> = { u1: 'HDPE Extruder 1', u2: 'EXT-Line2' };
const unitName = (id: string) => NAMES[id] ?? id;

const EXAMPLE = 'HDPE Extruder 1 22 h 30 min ÷ 1 = 22 h 30 min';
const full = () => reliabilityHelp({ definition: DEFINITION, example: EXAMPLE, basis: BASIS, mttrNote: MTTR_NOTE });

describe('Reliability help (page 17 rulings 6, 11, 14, 16–18, 20, 22)', () => {
  it('parts in order', () => {
    const help = full();
    expect(help.eyebrow).toBe('Downtime analysis');
    // sentence case mid-phrase, as every help title (batch B2): not the card title's capital
    expect(help.title).toBe('About reliability by unit');
    expect(headings(help)).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Where the figures lead', 'Micro-stops', 'When figures are missing', 'Data basis']);
    expect(help.sections.at(-1)?.text).toBe(BASIS);
    expect(headings(reliabilityHelp({ definition: DEFINITION, example: null, basis: null, mttrNote: null }))).not.toContain('Data basis');
  });

  it('words kept word for word', () => {
    const text = textOf(full());
    for (const words of [MTBF_TEXT, REPAIR_COLUMNS[0].note, REPAIR_COLUMNS[1].note, UNKNOWN_TIME_INFO, DEFINITION, MTTR_NOTE]) expect(text).toContain(words);
    expect(MTBF_TEXT).toBe('Mean time between failures: operating time ÷ number of failures (SMRP 3.5.1)');
    expect(termText(full(), 'MTBF')).toBe(MTBF_TEXT);
    expect(termText(full(), 'Failures')).toMatch(new RegExp(`^${DEFINITION}\\. `));
    expect(termText(full(), 'No repair evidence')).toBe(`${MTTR_NOTE}. Also shown when no failure was restored at all.`);
    expect(text).not.toMatch(SCREEN_WORDS);
  });

  it('example', () => {
    const rows = [row('u2', '7200', '0', null), row('u1', '81000', '1', '81000'), row('u1', '3600', '2', '1800')];
    expect(mtbfExample(rows, unitName, 'latin')).toBe(EXAMPLE);
    expect(mtbfExample([row('u2', '7200', '0', null)], unitName, 'latin')).toBeNull();
    expect(mtbfExample([], unitName, 'latin')).toBeNull();
    expect(mtbfExample([row('u1', '81000', '1', '81000')], unitName, 'persian')).toBe('HDPE Extruder 1 ۲۲ h ۳۰ min ÷ ۱ = ۲۲ h ۳۰ min');
    expect(fitLines(full())[0]).toBe(`MTBF = Exposure ÷ Failures, on each row: ${EXAMPLE}`);
    expect(fitLines(reliabilityHelp({ definition: DEFINITION, example: null, basis: BASIS, mttrNote: MTTR_NOTE }))[0]).toBe('MTBF = Exposure ÷ Failures, on each row');
  });

  it('no MTTR note, no claim', () => {
    const help = reliabilityHelp({ definition: DEFINITION, example: EXAMPLE, basis: BASIS, mttrNote: null });
    expect(termText(help, 'No repair evidence')).toBe('Also shown when no failure was restored at all.');
    expect(textOf(help)).not.toContain('MTTR needs active-repair evidence');
  });

  it('standards wording', () => {
    const text = textOf(full());
    for (const words of ['per unit and asset class', 'process trips', 'never the mean of their rows', 'a unit’s unplanned stops are not its failures']) expect(text).toContain(words);
    expect(text).toContain('No list of failures yet');
    expect(text).toContain('Causes & Pareto');
    expect(text).toContain('a failure still open counts in Failures and in neither mean until it is restored');
    expect(text).not.toMatch(/60 s|IEC|ISO 22400/);
  });

  it('without a definition yet, the failure term keeps its own sentence only', () => {
    const help = reliabilityHelp({ definition: undefined, example: null, basis: null, mttrNote: null });
    expect(termText(help, 'Failures')).toBe('Planned stops, slowdowns and maintenance overruns are never failures.');
  });
});
