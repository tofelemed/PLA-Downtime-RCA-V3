import { describe, expect, it } from 'vitest';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { periodStatementHelp, type PeriodStatementFacts } from './period-statement-help';
import { statementHelp } from './statement-help';

const STATEMENT = {
  uom: 't', planned: '240', actual: '208', shortfall: '32', availability: '32', performance: '0', quality: '0', transitionWithinStandard: '0', transitionOverStandard: '0', idleNoDemand: '0', unaccountedClassified: '0',
  grossAttributed: '32', recovery: '0', recoveryVerified: true, netAccounted: '32', toleranceAdjustment: '0', unaccounted: '0', revisionState: 'approved',
} as LossStatementView;

const FACTS: PeriodStatementFacts = {
  declared: true,
  ledger: 'plan',
  revision: { revision: 2, lifecycle: 'approved' },
  run: { startedAt: '2026-10-29T07:00:00.000Z', completedAt: '2026-10-29T07:03:00.000Z' },
  policies: [{ kind: 'loss_policy', version: 2 }, { kind: 'reconciliation_tolerance', version: 1 }],
  asOf: '2026-11-10T10:41:00.000Z',
  timezone: 'Asia/Tehran',
  pref: {},
};

const help = (facts: Partial<PeriodStatementFacts> = {}): CardHelpContent => statementHelp(STATEMENT, (v) => `${v} t`, periodStatementHelp({ ...FACTS, ...facts }));
const headings = (content: CardHelpContent) => content.sections.map((s) => s.heading);
const text = (content: CardHelpContent) => JSON.stringify(content);

describe('the period statement help (page 10 ruling 13; owner 13 Dec 2026: the formula only)', () => {
  it('one part, how the figures fit together, under the period title', () => {
    for (const facts of [{}, { declared: false }, { declared: false, ledger: 'capacity' as const }]) expect(headings(help(facts))).toEqual(['How the figures fit together']);
    expect(help().title).toBe('About the accounting result');
  });

  it('describes one period, never the window texts of the PLA statement page', () => {
    const all = text(help());
    for (const word of ['Include drafts', 'Approved only', 'selected units', 'left out of the total']) expect(all).not.toContain(word);
    expect(help().sections[0].lines?.[0]).toBe('Planned 240 t − actual good 208 t = shortfall 32 t');
  });

  it('no model words in the help', () => {
    for (const facts of [{}, { declared: false, ledger: 'capacity' as const }]) expect(text(help(facts))).not.toMatch(/\b(server|slices?|buckets?|numerators?|denominators?|engines?)\b/i);
  });
});
