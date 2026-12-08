import { describe, expect, it } from 'vitest';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { statementTotalHelp } from './statement-help';

const statement = (patch: Partial<LossStatementView> = {}): LossStatementView =>
  ({
    uom: 't', planned: '1392', actual: '1252', shortfall: '140', availability: '121', performance: '4', quality: '15',
    transitionWithinStandard: '0', transitionOverStandard: '0', transitionExcess: '0', idleNoDemand: '0', unaccountedClassified: '0', grossAttributed: '140', recovery: '0', recoveryVerified: true,
    netAccounted: '140', toleranceAdjustment: '0', unaccounted: '0', revisionState: 'provisional', ...patch,
  }) as LossStatementView;

const format = (value: string | null) => (value === null ? '—' : `${Number(value).toFixed(3)} t`);

describe('help of the statement Total (owner D10)', () => {
  it('has the four parts in reading order, titled "About the total" under the page name', () => {
    const help = statementTotalHelp(statement(), format);
    expect(help.eyebrow).toBe('Accounting statement');
    expect(help.title).toBe('About the total');
    expect(help.sections.map((s) => s.heading)).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'When figures are missing']);
  });

  it('writes how the figures fit together with the server figures, the loss kinds that are shown, and the tolerance only when not zero', () => {
    const lines = statementTotalHelp(statement(), format).sections[1].lines;
    expect(lines).toEqual([
      'Planned 1392.000 t − actual good 1252.000 t = shortfall 140.000 t',
      'Equipment downtime loss 121.000 t + reduced throughput loss 4.000 t + quality loss 15.000 t = gross attributed 140.000 t',
      'Gross attributed 140.000 t − verified recovery 0.000 t = net accounted 140.000 t',
      'Net accounted 140.000 t + unaccounted 0.000 t = shortfall 140.000 t',
    ]);
    const withExtras = statementTotalHelp(statement({ transitionOverStandard: '2', transitionExcess: '2', idleNoDemand: '1', toleranceAdjustment: '0.5', recoveryVerified: false }), format).sections[1].lines ?? [];
    expect(withExtras[1]).toContain('+ transition loss — over standard 2.000 t + idle — no demand 1.000 t = gross attributed');
    expect(withExtras[2]).toContain('− recovery (unverified) 0.000 t');
    expect(withExtras[3]).toBe('Net accounted 140.000 t + tolerance adjustment 0.500 t + unaccounted 0.000 t = shortfall 140.000 t');
  });

  it('lists every figure on the card with its meaning, in the card order', () => {
    const terms = statementTotalHelp(statement(), format).sections[2].terms ?? [];
    expect(terms.map((t) => t.term)).toEqual([
      'Planned production', 'Actual good production', 'Production shortfall', 'Unaccounted loss',
      'Equipment downtime loss', 'Reduced throughput loss', 'Quality loss',
      'Gross attributed loss', 'Verified recovery', 'Net accounted loss',
    ]);
    expect(terms[3].text).toBe('Shortfall nobody has explained yet: shortfall minus net accounted loss and tolerance adjustment.');
  });
});
