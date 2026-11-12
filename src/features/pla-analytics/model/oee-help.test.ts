import { describe, expect, it } from 'vitest';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import type { HelpSection } from '@/features/ux-kit/card-help';
import { oeeCardHelp } from './oee-help';

const textOf = (value: unknown): string => JSON.stringify(value);
const section = (sections: readonly HelpSection[], heading: string) => sections.find((entry) => entry.heading === heading);
const termOf = (sections: readonly HelpSection[], heading: string, term: string) => textOf(section(sections, heading)?.terms?.find((entry) => entry.term === term));
const kpi = (metric: string, value: string | null): KpiAggregateView => ({ metric, value, numerator: null, denominator: null, unit: 'ratio', quality: value === null ? 'unavailable' : 'ok', reason: value === null ? 'no_scheduled_time' : null, rows: 1, missing: 0 });
const TOTAL = [kpi('availability', '0.85'), kpi('performance', '0.8'), kpi('quality', '0.913'), kpi('oee', '0.621')];
const RECONCILED = TOTAL.map((view) => ({ ...view, metric: `reconciled_${view.metric}` }));
const OPTIONS = { approvedOnly: false };

describe('OEE page card help (page 5, rulings 10 and 11)', () => {
  it('operational help has the six sections in order', () => {
    const { info, help } = oeeCardHelp('operational', TOTAL, OPTIONS);
    // "What it shows" is the card's `info` and AnalyticsCard puts it first (owner D10)
    expect(info).toMatch(/scheduled time/);
    expect(help.title).toBe('About OEE');
    expect(help.sections.map((entry) => entry.heading)).toEqual(['How the figures fit together', 'Figures', 'Where the figures lead', 'Data basis', 'When figures are missing']);
    expect(oeeCardHelp('reconciled', RECONCILED, OPTIONS).help.title).toBe('About Reconciled PLA OEE');
  });

  it('says "added up over the window’s periods, never averaged" without "server" or "numerator" (UI review 5.5)', () => {
    for (const policy of ['operational', 'reconciled'] as const) {
      const card = oeeCardHelp(policy, policy === 'operational' ? TOTAL : RECONCILED, OPTIONS);
      expect(textOf(card)).not.toMatch(/server|numerator|denominator/i);
      expect(textOf(section(card.help.sections, 'How the figures fit together'))).toContain('added up over the window’s periods');
    }
  });

  it('never says Operational or ISO 22400', () => {
    for (const policy of ['operational', 'reconciled'] as const) {
      expect(textOf(oeeCardHelp(policy, policy === 'operational' ? TOTAL : RECONCILED, OPTIONS))).not.toMatch(/Operational|ISO 22400/);
    }
  });

  it('lists the four live figures as kpiText gives them, no product', () => {
    const fit = section(oeeCardHelp('operational', TOTAL, OPTIONS).help.sections, 'How the figures fit together');
    const figures = String(fit?.lines?.at(-1));
    expect(figures).toContain('OEE 62.1 %');
    expect(figures).toContain('Availability 85.0 %');
    expect(figures).toContain('Performance 80.0 %');
    expect(figures).toContain('Quality 91.3 %');
    expect(textOf(fit).match(/\d+(\.\d+)? %/g)).toEqual(['62.1 %', '85.0 %', '80.0 %', '91.3 %']);
    expect(textOf(fit)).toContain('OEE = Availability × Performance × Quality');
    const missing = section(oeeCardHelp('operational', [kpi('oee', null), ...TOTAL.slice(0, 3)], OPTIONS).help.sections, 'How the figures fit together');
    expect(String(missing?.lines?.at(-1))).toContain('OEE not available');
    expect(String(section(oeeCardHelp('reconciled', RECONCILED, OPTIONS).help.sections, 'How the figures fit together')?.lines?.at(-1))).toContain('Quality 91.3 %');
    // while the response loads there are no figures to list
    expect(textOf(section(oeeCardHelp('operational', undefined, OPTIONS).help.sections, 'How the figures fit together'))).not.toContain('With these figures');
  });

  it('availability names its denominator and the classes', () => {
    const availability = termOf(oeeCardHelp('operational', TOTAL, OPTIONS).help.sections, 'Figures', 'Availability');
    expect(availability).toContain('scheduled time');
    expect(availability).toContain('planned, unplanned and external stops inside the schedule');
  });

  it('performance names the micro-stop rule', () => {
    const performance = termOf(oeeCardHelp('operational', TOTAL, OPTIONS).help.sections, 'Figures', 'Performance');
    expect(performance).toContain('micro-stop threshold');
    expect(performance).toContain('slowdowns stay in run time');
  });

  it('data basis states the revision, the window rule and the basis; the card adds runs, policy, coverage and as of', () => {
    const basis = (policy: 'operational' | 'reconciled', approvedOnly: boolean) => textOf(section(oeeCardHelp(policy, TOTAL, { approvedOnly }).help.sections, 'Data basis'));
    expect(basis('operational', false)).toContain('Approved revision, else the open draft (provisional)');
    expect(basis('operational', true)).toContain('Approved revisions only');
    expect(basis('operational', false)).toContain('Periods whose start falls in the window');
    expect(basis('operational', false)).toContain('scheduled time');
    expect(basis('reconciled', false)).toContain('capacity ledger');
  });

  it('reconciled help names the capacity ledger, the fully classified rule and the waterfall pointer', () => {
    const help = textOf(oeeCardHelp('reconciled', RECONCILED, OPTIONS));
    expect(help).toContain('capacity ledger');
    expect(help).toContain('nothing unaccounted');
    expect(help).toContain('Overview waterfall with Ledger “Capacity”');
    expect(help).toContain('plan-ledger');
    expect(textOf(section(oeeCardHelp('operational', TOTAL, OPTIONS).help.sections, 'Where the figures lead'))).not.toContain('plan-ledger');
  });

  it('where the figures lead says why OEE has no link', () => {
    const oee = termOf(oeeCardHelp('operational', TOTAL, OPTIONS).help.sections, 'Where the figures lead', 'OEE');
    expect(oee).toContain('No link of its own');
    expect(oee).toContain('Trends');
    const leads = textOf(section(oeeCardHelp('operational', TOTAL, OPTIONS).help.sections, 'Where the figures lead'));
    expect(leads).toContain('Loss events ↗');
    expect(leads).toContain('Dispositions ↗');
    expect(leads).toContain('overlap the window');
  });
});
