import { describe, expect, it } from 'vitest';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { periodStatementHelp, type PeriodStatementFacts } from './period-statement-help';
import { statementHelp } from './statement-help';

const STATEMENT = {
  uom: 't', planned: '240', actual: '208', shortfall: '32', availability: '32', performance: '0', quality: '0', transitionWithinStandard: '0', transitionOverStandard: '0', transitionExcess: '0', idleNoDemand: '0', unaccountedClassified: '0',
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

describe('the period statement help (page 10 ruling 13)', () => {
  it('declared: the parts in order, with the stops cross-check; Data basis last', () => {
    expect(headings(help())).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Checks', 'Stops cross-check', 'Raw calculation', 'Ledger', 'When figures are missing', 'Data basis']);
    expect(help().title).toBe('About the accounting result');
  });

  it('computed: no stops cross-check part', () => {
    expect(headings(help({ declared: false }))).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Checks', 'Raw calculation', 'Ledger', 'When figures are missing', 'Data basis']);
  });

  it('describes one period, never the window texts of the PLA statement page', () => {
    const all = text(help());
    for (const word of ['Include drafts', 'Approved only', 'selected units', 'left out of the total']) expect(all).not.toContain(word);
    expect(help().sections[0].text).toMatch(/revision 2 \(approved\)/);
  });

  it('the ledger part says the statement stays on the plan ledger, also while the band shows capacity', () => {
    const ledger = (facts: Partial<PeriodStatementFacts>) => String(help(facts).sections.find((s) => s.heading === 'Ledger')?.text);
    expect(ledger({ declared: false, ledger: 'capacity' })).toMatch(/always on the plan ledger/);
    expect(ledger({ declared: false, ledger: 'capacity' })).toMatch(/capacity ledger is chosen/i);
    expect(ledger({ declared: true })).toMatch(/no capacity ledger is computed/);
  });

  it('Data basis states only the given revision, run, policies and time', () => {
    const basis = String(help().sections.at(-1)?.text);
    for (const part of ['revision 2', '29 Oct 10:33', 'Loss policy v2', 'Reconciliation tolerance v1', '10 Nov 14:11', 'plant clock']) expect(basis).toContain(part);
    const bare = String(help({ run: null, policies: [], asOf: null }).sections.at(-1)?.text);
    expect(bare).toContain('not calculated yet');
    expect(bare).not.toContain('as of');
  });

  it('no model words in the help', () => {
    for (const facts of [{}, { declared: false, ledger: 'capacity' as const }]) expect(text(help(facts))).not.toMatch(/\b(server|slices?|buckets?|numerators?|denominators?|engines?)\b/i);
  });
});
