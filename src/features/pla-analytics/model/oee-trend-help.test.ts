import { describe, expect, it } from 'vitest';
import type { HelpSection } from '@/features/ux-kit/card-help';
import { oeeGroupHelp, oeeTrendHelp } from './oee-trend-help';

const textOf = (value: unknown): string => JSON.stringify(value);
const section = (sections: readonly HelpSection[], heading: string) => sections.find((entry) => entry.heading === heading);

describe('OEE trend help (page 4 ruling 5)', () => {
  it('has its sections in order; "What it shows" is the info and the card adds "Data basis" itself', () => {
    const { info, help } = oeeTrendHelp('operational');
    expect(typeof info).toBe('string');
    expect(help.title).toBe('About the OEE trend');
    expect(help.sections.map((entry) => entry.heading)).toEqual(['How the figures fit together', 'Figures', 'Where the figures lead', 'Policy and grain', 'When figures are missing']);
  });

  it('explains the two policies differently, never as "ISO 22400" or "Operational"', () => {
    const operational = oeeTrendHelp('operational').help.sections;
    const reconciled = oeeTrendHelp('reconciled').help.sections;
    expect(textOf(section(operational, 'How the figures fit together'))).not.toEqual(textOf(section(reconciled, 'How the figures fit together')));
    expect(textOf(section(operational, 'How the figures fit together'))).toContain('run time ÷ scheduled time');
    expect(textOf(section(reconciled, 'How the figures fit together'))).toContain('capacity');
    for (const help of [oeeTrendHelp('operational'), oeeTrendHelp('reconciled'), oeeGroupHelp('unit', 'reconciled'), oeeGroupHelp('product', 'operational')]) {
      expect(textOf(help)).not.toMatch(/ISO 22400|Operational/);
      expect(help.help.sections.map((entry) => entry.heading)).not.toContain('Data basis');
    }
  });

  it('names Availability\'s denominator, the schedule classes and the micro-stop rule (downtime-sme M2, M4, M6)', () => {
    const figures = textOf(section(oeeTrendHelp('operational').help.sections, 'Figures'));
    expect(figures).toContain('scheduled time');
    expect(figures).toContain('planned, unplanned and external stops inside the schedule');
    expect(figures).toContain('micro-stop threshold');
  });

  it('the reconciled help says the linked events carry plan-ledger quantities', () => {
    expect(textOf(section(oeeTrendHelp('reconciled').help.sections, 'Where the figures lead'))).toContain('plan-ledger');
    expect(textOf(section(oeeTrendHelp('operational').help.sections, 'Where the figures lead'))).not.toContain('plan-ledger');
  });

  it('never says "bucket", "numerator" or "server" (UI review 4.5)', () => {
    for (const help of [oeeTrendHelp('operational'), oeeTrendHelp('reconciled', true), oeeGroupHelp('unit', 'operational'), oeeGroupHelp('product', 'reconciled')]) expect(textOf(help)).not.toMatch(/bucket|numerator|server/i);
  });

  it('states the revision selection', () => {
    expect(textOf(section(oeeTrendHelp('operational').help.sections, 'Policy and grain'))).toContain('approved revision, else the open draft (provisional)');
    expect(textOf(section(oeeTrendHelp('operational', true).help.sections, 'Policy and grain'))).toContain('approved revisions only');
  });

  it('OEE by unit leads to the unit\'s loss events; OEE by product says there is no product filter', () => {
    expect(oeeGroupHelp('unit', 'operational').help.title).toBe('About OEE by unit');
    expect(textOf(section(oeeGroupHelp('unit', 'operational').help.sections, 'Where the figures lead'))).toContain('loss events');
    expect(textOf(section(oeeGroupHelp('product', 'operational').help.sections, 'Where the figures lead'))).toContain('no product filter');
  });
});
