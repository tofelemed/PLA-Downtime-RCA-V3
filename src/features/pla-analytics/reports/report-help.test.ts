import { describe, expect, it } from 'vitest';
import type { HelpSection } from '@/features/ux-kit/card-help';
import { OPS_REPORT_HELP } from '@/features/ops-reports/model/ops-report-help';
import { cardHelpOf, PLA_REPORT_HELP, ruleHelpOf, type ReportHelpEntry } from './report-help';

const ALL: ReadonlyArray<readonly [string, ReportHelpEntry]> = [...Object.entries(PLA_REPORT_HELP), ...Object.entries(OPS_REPORT_HELP)];

/** Every word of an entry: what it shows, then each part's heading, text, lines and terms. */
function wordsOf(entry: ReportHelpEntry): string {
  const parts = (section: HelpSection) => [section.heading, section.text, ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, term.text])];
  return [entry.shows, ...(entry.sections ?? []).flatMap(parts)].map((part) => (typeof part === 'string' ? part : '')).join(' ');
}

describe('page 40 Reports: one help per card (rulings 8, 15; T4)', () => {
  it('every card’s help reads under "Reports" and starts with what it shows; the rule help leaves that to the card’s own text', () => {
    expect(ALL.length).toBeGreaterThanOrEqual(25);
    for (const [id, entry] of ALL) {
      const card = cardHelpOf(entry);
      expect(card.eyebrow, id).toBe('Reports');
      expect(card.sections[0], id).toEqual({ heading: 'What it shows', text: entry.shows });
      const rule = ruleHelpOf(entry);
      expect(rule.eyebrow, id).toBe('Reports');
      expect(rule.sections.some((section) => section.heading === 'What it shows'), id).toBe(false);
    }
  });

  it('the former ⓘ texts are the cards’ "What it shows", word for word', () => {
    expect(PLA_REPORT_HELP.oeeByDay.shows).toBe('Operational OEE with its availability, performance and quality per plant date the periods start on.');
    expect(PLA_REPORT_HELP.downtimeByReason.shows).toBe('Stopped time per reason over the chosen periods, largest first, with its share and the number of periods it appears in. "Not coded" collects the stops without a reason.');
    expect(OPS_REPORT_HELP.dailyOee.shows).toBe('The operational OEE of the chosen days with its availability, performance and quality, over the same periods (the reconciled OEE is not part of this report).');
    expect(OPS_REPORT_HELP.rateLoss.shows).toBe('Equivalent downtime: the rate lost by slowdowns as time at the reference rate.');
    expect(OPS_REPORT_HELP.planAdherence.shows).toBe("Volume adherence counts each day's output only up to that day's plan.");
    expect(OPS_REPORT_HELP.compliance.shows).toBe('Coding delay: from the end of a stop to its first coding with a reason.');
  });

  it('each report’s rule of DECISIONS 2026-10-20 is in plain words', () => {
    expect(wordsOf(OPS_REPORT_HELP.transitionList)).toContain('the standard the calculation applied');
    expect(wordsOf(OPS_REPORT_HELP.transitionPairs)).toContain('the standard the calculation applied');
    expect(wordsOf(OPS_REPORT_HELP.chronic)).toContain('medians');
    expect(wordsOf(OPS_REPORT_HELP.planAdherence)).toContain("only up to that day's plan");
    expect(wordsOf(OPS_REPORT_HELP.production)).toMatch(/Downgrade \+ transition off-grade \+ scrap \+ rework/);
    expect(wordsOf(OPS_REPORT_HELP.handoverEvents)).toContain('earliest start to the latest end');
    expect(wordsOf(OPS_REPORT_HELP.restatements)).toContain('200');
    expect(wordsOf(OPS_REPORT_HELP.reliabilityMtbf)).toContain('each of the last three months');
    expect(wordsOf(OPS_REPORT_HELP.rcaClosed)).toContain('before the end of its due date');
    expect(wordsOf(OPS_REPORT_HELP.scorecard)).toContain('Not fully valued');
    expect(wordsOf(OPS_REPORT_HELP.compliance)).toContain('90th percentile');
  });

  it('where rows lead, or the page that holds the detail when they lead nowhere (ruling 15)', () => {
    expect(wordsOf(PLA_REPORT_HELP.downtimeByReason)).toMatch(/opens its stops/);
    expect(wordsOf(OPS_REPORT_HELP.handoverEvents)).toMatch(/opens its event page/);
    expect(wordsOf(OPS_REPORT_HELP.reliabilityMtbf)).toContain('Reliability (MTBF/MTTR)');
    expect(wordsOf(OPS_REPORT_HELP.production)).toContain('Accounting statement');
  });

  it('no code words', () => {
    for (const [id, entry] of ALL) expect(wordsOf(entry), id).not.toMatch(/\b(server|slices?|buckets?|payload|engine|upsert)\b/i);
  });
});
