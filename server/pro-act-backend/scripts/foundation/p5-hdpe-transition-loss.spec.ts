import { parseArgs, planSteps } from './p5-hdpe-transition-loss';

describe('p5-hdpe-transition-loss (5.1, N5, O1)', () => {
  it('plans one draft per HDPE scope still on planned, approved by a second person', () => {
    expect(
      planSteps([
        { unitId: 'ext1', value: 'planned' },
        { unitId: null, value: 'loss' },
      ]),
    ).toEqual([{ unitId: 'ext1', author: 'reza', approver: 'maryam' }]);
  });

  it('plans nothing when every scope already books transition loss', () => {
    expect(planSteps([{ unitId: null, value: 'loss' }])).toEqual([]);
  });

  it('O1: --effective-from defaults to the approval instant and refuses a backdate', () => {
    expect(parseArgs([]).effectiveFrom).toBe('approval');
    expect(parseArgs(['--effective-from', 'approval']).effectiveFrom).toBe(
      'approval',
    );
    expect(() =>
      parseArgs(['--effective-from', '2026-11-01T02:30:00Z']),
    ).toThrow(/approval instant/);
  });

  it('reads --dry-run and --dev-db', () => {
    expect(parseArgs(['--dry-run', '--dev-db'])).toEqual({
      dryRun: true,
      devDb: true,
      effectiveFrom: 'approval',
    });
  });
});
