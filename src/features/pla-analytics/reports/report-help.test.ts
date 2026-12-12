import { describe, expect, it } from 'vitest';
import { OPS_REPORT_HELP } from '@/features/ops-reports/model/ops-report-help';
import { OEE_FORMULA, PLA_REPORT_HELP, ruleHelpOf, type ReportHelpEntry } from './report-help';

const ALL: ReadonlyArray<readonly [string, ReportHelpEntry]> = [...Object.entries(PLA_REPORT_HELP), ...Object.entries(OPS_REPORT_HELP)];

/** Every word of an entry's "?": its formula lines, then its rule. */
const wordsOf = (entry: ReportHelpEntry) => [...entry.formula, entry.rule ?? ''].join(' ');

describe('Reports "?" (owner P01 D4, 13 Dec 2026): the formula and at most one hard rule', () => {
  it('every help is "Formula" with its lines, then at most one "Rule" of one sentence; no eyebrow and no "What it shows"', () => {
    for (const [id, entry] of ALL) {
      const help = ruleHelpOf(entry);
      expect(help.eyebrow, id).toBeUndefined();
      expect(help.sections[0], id).toEqual({ heading: 'Formula', lines: entry.formula });
      expect(entry.formula.length, id).toBeGreaterThan(0);
      expect(help.sections.length, id).toBeLessThanOrEqual(2);
      if (entry.rule) {
        expect(help.sections[1], id).toEqual({ heading: 'Rule', text: entry.rule });
        expect(entry.rule.split(/[.!?](\s|$)/).filter((part) => part.trim().length > 1).length, id).toBe(1);
      }
    }
  });

  it('only cards whose figures are worked out keep a "?"; lists, event tables and status cards have none', () => {
    const kept = ALL.map(([id]) => id);
    for (const gone of ['eventStatus', 'lossBreakdown', 'handoverEvents', 'handoverNotes', 'certification', 'restatements', 'dispositions', 'rcaOpen', 'rcaClosed', 'downtimeByReason', 'exports']) expect(kept).not.toContain(gone);
    for (const formula of ['oeeByDay', 'lossValue', 'economicBreakdown', 'dailyOee', 'production', 'rateLoss', 'planAdherence', 'compliance', 'reliabilityMtbf', 'chronic', 'scorecard']) expect(kept).toContain(formula);
  });

  it('the formulas say what each worked-out figure is', () => {
    expect(OPS_REPORT_HELP.dailyOee.formula).toEqual(OEE_FORMULA);
    expect(OEE_FORMULA[0]).toBe('OEE = Availability × Performance × Quality');
    expect(wordsOf(OPS_REPORT_HELP.production)).toContain('Prime yield = Prime ÷ Gross output');
    expect(wordsOf(OPS_REPORT_HELP.production)).toMatch(/Off-grade = Downgrade \+ Transition off-grade \+ Scrap \+ Rework/);
    expect(wordsOf(OPS_REPORT_HELP.planAdherence)).toContain('Σ min(Actual, Plan) per day ÷ Σ Plan');
    expect(wordsOf(OPS_REPORT_HELP.transitionList)).toContain('the standard the calculation applied');
    expect(wordsOf(OPS_REPORT_HELP.reliabilityMtbf)).toContain('each of the last three months');
    expect(wordsOf(OPS_REPORT_HELP.scorecard)).toContain('Capacity lost = (Capacity − Good output) ÷ Capacity');
    expect(wordsOf(PLA_REPORT_HELP.lossValue)).toContain('never 0');
    expect(wordsOf(PLA_REPORT_HELP.economicBreakdown)).toContain('not broken down');
  });

  it('no code words and no "server"', () => {
    for (const [id, entry] of ALL) expect(wordsOf(entry), id).not.toMatch(/\b(server|slices?|buckets?|payload|engine|upsert)\b/i);
  });
});
