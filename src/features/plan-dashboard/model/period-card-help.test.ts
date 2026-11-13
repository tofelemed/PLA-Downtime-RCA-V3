import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { actualsHelp, adjustmentsHelp, dispositionsHelp, lossLinesHelp, waterfallHelp } from './period-card-help';

const headings = (content: CardHelpContent) => content.sections.map((s) => s.heading);
const MODEL_WORDS = /\b(server|slices?|buckets?|numerators?|denominators?|engines?)\b/i;

describe('card help of the Reconciliation and Actuals & quality tabs (page 10 rulings 18–20)', () => {
  it('loss lines: candidates and decisions, manual lines, the tolerance line, saving', () => {
    const help = lossLinesHelp();
    expect(help.title).toBe('About loss lines (plan ledger)');
    expect(headings(help)).toEqual(['What it shows', 'Automatic candidates', 'Manual lines', 'Tolerance adjustment line', 'Saving']);
    expect(JSON.stringify(help)).toMatch(/production accountant/);
  });

  it('waterfall: bars, colours, the closing check, the ledger, the planned transition and where its rows are', () => {
    const help = waterfallHelp('plan');
    expect(help.title).toBe('About the waterfall');
    expect(headings(help)).toEqual(['What it shows', 'Bars and colours', 'Closes to actual', 'Ledger', 'Planned grade transition', 'Where the rows are']);
    expect(JSON.stringify(waterfallHelp('capacity'))).toMatch(/capacity ledger/);
  });

  it('actuals: what each figure means, coverage names its whole', () => {
    const help = actualsHelp();
    expect(help.title).toBe('About the actuals');
    expect(headings(help)).toEqual(['What it shows', 'Figures', 'Sources and findings']);
    const coverage = help.sections[1].terms?.find((t) => t.term === 'Coverage');
    expect(String(coverage?.text)).toMatch(/share of the period’s time/);
  });

  it('adjustments and dispositions keep the sentence that left the card', () => {
    expect(JSON.stringify(adjustmentsHelp())).toContain('Corrections of the measured output; they count once a manager approver approves them.');
    expect(adjustmentsHelp().title).toBe('About actuals adjustments');
    expect(JSON.stringify(dispositionsHelp())).toContain('Lab and quality decisions on the lots made in this period; they count once a Quality / Lab approver approves them.');
    expect(dispositionsHelp().title).toBe('About product dispositions');
  });

  it('no model words', () => {
    for (const help of [lossLinesHelp(), waterfallHelp('plan'), actualsHelp(), adjustmentsHelp(), dispositionsHelp()]) expect(JSON.stringify(help)).not.toMatch(MODEL_WORDS);
  });
});
