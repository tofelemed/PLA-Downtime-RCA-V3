import { parseArgs, planSteps, scopesOf } from './p5-hdpe-transition-loss';

describe('p5-hdpe-transition-loss (5.1, N5, O1)', () => {
  it('plans one draft per HDPE scope still on planned, approved by a second person', () => {
    expect(
      planSteps([
        { unitId: 'ext1', value: 'planned' },
        { unitId: null, value: 'loss' },
      ]),
    ).toEqual([{ unitId: 'ext1', author: 'reza', approver: 'maryam' }]);
  });

  it('lists the plant version and every unit with its own override, not only Extruder1 (P5 review M10)', () => {
    const plant = {
      id: 'v0',
      unitId: null,
      transitionAllowanceInPlan: 'loss' as const,
      effectiveFrom: '',
    };
    const views = [
      {
        id: 'v1',
        unitId: 'ext1',
        transitionAllowanceInPlan: 'planned' as const,
        effectiveFrom: '',
      },
      {
        id: 'v0',
        unitId: null,
        transitionAllowanceInPlan: 'loss' as const,
        effectiveFrom: '',
      },
      {
        id: 'v2',
        unitId: 'silo',
        transitionAllowanceInPlan: 'planned' as const,
        effectiveFrom: '',
      },
    ];
    const scopes = scopesOf(plant, ['ext1', 'reactor', 'silo'], views);
    expect(scopes).toEqual([
      { unitId: null, value: 'loss' },
      { unitId: 'ext1', value: 'planned' },
      { unitId: 'silo', value: 'planned' },
    ]);
    expect(planSteps(scopes).map((s) => s.unitId)).toEqual(['ext1', 'silo']);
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
