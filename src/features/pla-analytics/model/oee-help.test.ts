import { describe, expect, it } from 'vitest';
import { oeeCardHelp } from './oee-help';

const textOf = (value: unknown): string => JSON.stringify(value);

describe('OEE page card help (owner 13 Dec 2026, round 3: formula only)', () => {
  it('one "Formula" section per policy, titled by the policy', () => {
    expect(oeeCardHelp('operational').title).toBe('About OEE');
    expect(oeeCardHelp('reconciled').title).toBe('About Reconciled PLA OEE');
    for (const policy of ['operational', 'reconciled'] as const) expect(oeeCardHelp(policy).sections.map((entry) => entry.heading)).toEqual(['Formula']);
  });

  it('operational: the identity and its three parts, then the summing rule', () => {
    const lines = oeeCardHelp('operational').sections[0].lines ?? [];
    expect(lines.slice(0, 4)).toEqual(['OEE = Availability × Performance × Quality', 'Availability = run time ÷ scheduled time', 'Performance = output at the sustained rate ÷ run time', 'Quality = good ÷ total output']);
    expect(String(lines.at(-1))).toContain('never an average of percentages');
  });

  it('reconciled: capacity ledger formulas and the fully classified rule', () => {
    const help = textOf(oeeCardHelp('reconciled'));
    expect(help).toContain('good ÷ capacity');
    expect(help).toContain('capacity ledger');
    expect(help).toContain('holds unaccounted loss');
  });

  it('no documentation: no meanings, drills, data basis or live figures; never Operational or ISO 22400', () => {
    for (const policy of ['operational', 'reconciled'] as const) {
      const help = textOf(oeeCardHelp(policy));
      expect(help).not.toMatch(/Operational|ISO 22400|With these figures|Loss events|Data basis|server|numerator/);
    }
  });
});
