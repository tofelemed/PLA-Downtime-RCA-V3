import { describe, expect, it } from 'vitest';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { barShare, ledgerRows, lossKindRows, totalTiles } from './statement-total';

const statement = (patch: Partial<LossStatementView> = {}): LossStatementView =>
  ({
    uom: 't',
    planned: '1392',
    actual: '1252',
    shortfall: '140',
    availability: '121',
    performance: '4',
    quality: '15',
    transitionWithinStandard: '0', transitionOverStandard: '0', transitionExcess: '0', idleNoDemand: '0',
    unaccountedClassified: '0',
    grossAttributed: '140',
    recovery: '0',
    recoveryVerified: true,
    netAccounted: '140',
    toleranceAdjustment: '0',
    unaccounted: '0',
    revisionState: 'provisional',
    ...patch,
  }) as LossStatementView;

describe('statement Total, Option A (owner D8): which server figure goes where', () => {
  it('tiles: Planned, Actual good, Production shortfall (the highlighted one) and Unaccounted loss, in that order', () => {
    const tiles = totalTiles(statement());
    expect(tiles.map((t) => [t.key, t.label, t.value])).toEqual([
      ['planned', 'Planned production', '1392'],
      ['actual', 'Actual good production', '1252'],
      ['shortfall', 'Production shortfall', '140'],
      ['unaccounted', 'Unaccounted loss', '0'],
    ]);
    expect(tiles.filter((t) => t.highlight).map((t) => t.key)).toEqual(['shortfall']);
  });

  it('losses by kind: the three components always, transition and classified unaccounted only when not zero', () => {
    expect(lossKindRows(statement()).map((r) => r.key)).toEqual(['availability', 'performance', 'quality']);
    const both = lossKindRows(statement({ transitionWithinStandard: '1.5', transitionOverStandard: '0.5', transitionExcess: '2', idleNoDemand: '3', unaccountedClassified: '1' }));
    expect(both.map((r) => [r.key, r.label])).toEqual([
      ['availability', 'Equipment downtime loss'],
      ['performance', 'Reduced throughput loss'],
      ['quality', 'Quality loss'],
      ['transitionWithinStandard', 'Transition loss — within standard'],
      ['transitionOverStandard', 'Transition loss — over standard'],
      ['idleNoDemand', 'Idle — no demand'],
      ['unaccountedClassified', 'Classified as unaccounted'],
    ]);
  });

  it('how it is accounted: gross, the recovery as an offset, net as the total; tolerance only when not zero', () => {
    expect(ledgerRows(statement()).map((r) => [r.key, r.op, r.total ?? false])).toEqual([
      ['grossAttributed', '', false],
      // the recovery's minus sits in the operator column, like "=" (UI review 2.8)
      ['recovery', '−', false],
      ['netAccounted', '=', true],
    ]);
    expect(ledgerRows(statement({ recoveryVerified: false }))[1].label).toBe('Recovery (unverified)');
    expect(ledgerRows(statement({ toleranceAdjustment: '0.5' })).map((r) => r.key)).toContain('toleranceAdjustment');
  });

  it('a bar is drawn as a share of the gross attributed loss, capped at the full width; none when the gross is zero or unknown', () => {
    expect(barShare('121', '140')).toBeCloseTo(0.864, 3);
    expect(barShare('150', '140')).toBe(1);
    expect(barShare('-3', '140')).toBe(0);
    expect(barShare('5', '0')).toBeNull();
    expect(barShare('5', null)).toBeNull();
    expect(barShare(null, '140')).toBeNull();
  });
});
