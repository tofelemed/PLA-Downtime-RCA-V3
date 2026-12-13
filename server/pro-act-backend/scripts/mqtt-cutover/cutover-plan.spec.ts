import {
  auditDetail,
  describeMapping,
  OpenMapping,
  parseCutoverArgs,
  planCutover,
  SCRIPT_NAME,
} from './cutover-plan';

const AT = '2026-12-20T06:00:00+03:30';
const SWITCH = new Date(AT);

const mapping = (
  id: string,
  unitCode: string,
  from: string,
  version = 1,
): OpenMapping => ({
  id,
  unitId: `unit-${unitCode}`,
  unitCode,
  version,
  effectiveFrom: new Date(from),
});

describe('MQTT cutover arguments', () => {
  it('a dry run needs only the tenant and the instant', () => {
    expect(
      parseCutoverArgs(['--tenant', 'HDPE-TRAIN', '--at', AT, '--dry-run']),
    ).toEqual({ tenant: 'HDPE-TRAIN', at: SWITCH, dryRun: true });
  });

  it('a write needs the actor and the confirmed database', () => {
    expect(() =>
      parseCutoverArgs(['--tenant', 'HDPE-TRAIN', '--at', AT]),
    ).toThrow(/--actor/);
    expect(
      parseCutoverArgs([
        '--tenant',
        'HDPE-TRAIN',
        '--at',
        AT,
        '--actor',
        'Sara',
        '--confirm-database',
        'proact',
      ]),
    ).toEqual({
      tenant: 'HDPE-TRAIN',
      at: SWITCH,
      dryRun: false,
      actor: 'Sara',
      confirmDatabase: 'proact',
    });
  });

  it('the tenant and an instant with a zone are required', () => {
    expect(() => parseCutoverArgs(['--at', AT, '--dry-run'])).toThrow(
      /--tenant/,
    );
    expect(() =>
      parseCutoverArgs(['--tenant', 'T', '--at', '2026-12-20', '--dry-run']),
    ).toThrow(/--at/);
    expect(() =>
      parseCutoverArgs([
        '--tenant',
        'T',
        '--at',
        '2026-12-20T06:00:00',
        '--dry-run',
      ]),
    ).toThrow(/zone/);
  });
});

describe('MQTT cutover plan', () => {
  it('ends every mapping that started before the instant, ordered by unit; later ones are blocked', () => {
    const plan = planCutover(
      [
        mapping('b', 'Extruder2', '2026-11-01T00:00:00Z'),
        mapping('a', 'Extruder1', '2026-10-01T00:00:00Z', 2),
        mapping('c', 'Pelletizer', AT),
      ],
      SWITCH,
    );
    expect(plan.toEnd.map((m) => m.id)).toEqual(['a', 'b']);
    expect(plan.blocked.map((m) => m.id)).toEqual(['c']);
  });

  it('nothing open, nothing to do', () => {
    expect(planCutover([], SWITCH)).toEqual({ toEnd: [], blocked: [] });
  });

  it('describes the change and records it with the operator and both instants', () => {
    const m = mapping('a', 'Extruder1', '2026-10-01T00:00:00Z', 2);
    expect(describeMapping(m, SWITCH)).toBe(
      'Extruder1 mapping v2 (a): 2026-10-01T00:00:00.000Z → open; ends 2026-12-20T02:30:00.000Z',
    );
    expect(auditDetail(m, { at: SWITCH, actor: 'Sara' })).toEqual({
      script: SCRIPT_NAME,
      actor: 'Sara',
      unitId: 'unit-Extruder1',
      unitCode: 'Extruder1',
      version: 2,
      effectiveFrom: '2026-10-01T00:00:00.000Z',
      effectiveTo: '2026-12-20T02:30:00.000Z',
    });
  });
});
