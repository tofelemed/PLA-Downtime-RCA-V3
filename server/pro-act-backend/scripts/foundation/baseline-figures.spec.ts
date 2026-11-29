import {
  BaselineFile,
  Figure,
  diffFigures,
  flattenFigures,
  mergeFigures,
  parseBaselineFile,
  reportEnvelopeOf,
  reportFigures,
} from './baseline-figures';

const file = (figures: Record<string, Figure>): BaselineFile => ({
  meta: {
    tenantCode: 'HDPE-TRAIN',
    window: {
      from: '2026-10-31T20:30:00.000Z',
      to: '2026-11-14T20:30:00.000Z',
    },
    gitCommit: 'abc123',
    dumpFile: 'proact-2026-11-29-baseline.dump',
    exportedAt: '2026-11-29T10:00:00.000Z',
  },
  figures,
});

describe('flattenFigures (F0 step 1, B-0.3 a/b)', () => {
  it('flattens nested report figures into stable keys and drops volatile ids and timestamps', () => {
    const flat = flattenFigures(
      {
        items: [
          {
            unitCode: 'Extruder1',
            localDate: '2026-11-03',
            shortfall: '41.530',
            calculationRunId: 'r1',
            computedAt: '2026-11-29T10:00:00Z',
          },
        ],
      },
      'statement',
    );
    expect(flat).toEqual({
      'statement/Extruder1/2026-11-03/shortfall': '41.530',
    });
  });

  it('keeps keys that merely end in "at" or "id" (case-sensitive volatile rule)', () => {
    expect(
      flattenFigures(
        {
          flat: 1,
          paid: true,
          valid: false,
          unitId: 'u1',
          createdAt: 'x',
          id: 'y',
        },
        'r',
      ),
    ).toEqual({ 'r/flat': 1, 'r/paid': true, 'r/valid': false });
  });

  it('keys KPI groups by key and their metrics by metric (kpi-reports-v2.view.ts ReportGroupView)', () => {
    expect(
      flattenFigures(
        {
          groups: [
            {
              key: '2026-11-03',
              label: '3 Nov',
              metrics: [{ metric: 'availability', value: '0.912' }],
            },
          ],
        },
        'oee-day/Extruder1',
      ),
    ).toEqual({
      'oee-day/Extruder1/2026-11-03/label': '3 Nov',
      'oee-day/Extruder1/2026-11-03/availability/value': '0.912',
    });
  });

  it('throws on a duplicate key instead of overwriting a figure', () => {
    expect(() =>
      flattenFigures(
        {
          items: [
            { localDate: '2026-11-03', shortfall: '1' },
            { localDate: '2026-11-03', shortfall: '2' },
          ],
        },
        'statement/Extruder1',
      ),
    ).toThrow('duplicate figure key statement/Extruder1/2026-11-03/shortfall');
  });

  it('uses the non-null identity keys in order and never makes an identity key a figure', () => {
    expect(
      flattenFigures(
        {
          items: [
            { localDate: '2026-11-03', shiftName: null, grain: 'day' },
            { localDate: '2026-11-03', shiftName: 'A', grain: 'shift' },
          ],
        },
        's',
      ),
    ).toEqual({ 's/2026-11-03/grain': 'day', 's/2026-11-03/A/grain': 'shift' });
  });

  it('makes an array of plain values one figure (its JSON) under its property name', () => {
    expect(
      flattenFigures(
        { groups: [{ key: 'R1', reasons: ['b', 'a'], flags: [] }] },
        'tree',
      ),
    ).toEqual({ 'tree/R1/reasons': '["b","a"]' });
  });

  it('refuses an array that mixes records and plain values', () => {
    expect(() => flattenFigures({ items: [{ key: 'a' }, 'b'] }, 'r')).toThrow(
      'mixed array at r',
    );
  });
});

describe('mergeFigures', () => {
  it('adds the figures of another section and throws on a key both have', () => {
    const target: Record<string, Figure> = { 'r/a': 1 };
    mergeFigures(target, { 'r/b': 2 });
    expect(target).toEqual({ 'r/a': 1, 'r/b': 2 });
    expect(() => mergeFigures(target, { 'r/a': 1 })).toThrow(
      'duplicate figure key r/a',
    );
  });
});

describe('reportEnvelopeOf and reportFigures', () => {
  const body = (data: Record<string, unknown>, tenantId = 't1') => ({
    data,
    calculationRunId: 'run-1',
    policyVersion: '3',
    dataQuality: { missingCount: 0, provisionalCount: 1 },
    coverage: { from: 'f', to: 't', ratio: 1 },
    isProvisional: true,
    asOf: '2026-11-29T10:00:00.000Z',
    scope: { tenantId, unitIds: ['u1'] },
  });

  it('keeps quality and coverage, never asOf or scope, and gives a secondary array its own prefix', () => {
    const data = {
      groups: [
        { key: null, label: null, metrics: [{ metric: 'oee', value: '0.5' }] },
      ],
      total: [{ metric: 'oee', value: '0.6' }],
    };
    const envelope = reportEnvelopeOf(body(data), 't1', '/v2/reports/oee');
    expect(() => reportFigures(envelope, 'r')).toThrow(
      'duplicate figure key r/oee/value',
    );
    expect(reportFigures(envelope, 'r', ['total'])).toEqual({
      'r/dataQuality/missingCount': 0,
      'r/dataQuality/provisionalCount': 1,
      'r/coverage/from': 'f',
      'r/coverage/to': 't',
      'r/coverage/ratio': 1,
      'r/isProvisional': true,
      'r/policyVersion': '3',
      'r/label': null,
      'r/oee/value': '0.5',
      'r/total/oee/value': '0.6',
    });
  });

  it('takes a nested section without changing the response', () => {
    const data = {
      calendarBasis: { label: 'x', total: [{ metric: 'm', value: '1' }] },
    };
    const envelope = reportEnvelopeOf(body(data), 't1', 'p');
    const figures = reportFigures(envelope, 'r', ['calendarBasis.total']);
    expect(figures['r/calendarBasis/total/m/value']).toBe('1');
    expect(figures['r/calendarBasis/label']).toBe('x');
    expect(data.calendarBasis.total).toHaveLength(1);
  });

  it('refuses a response answered for another plant', () => {
    expect(() => reportEnvelopeOf(body({}, 't2'), 't1', 'p')).toThrow(
      'p answered for another plant',
    );
  });
});

describe('diffFigures (tolerance 0)', () => {
  it('reports a changed, an added and a removed figure; equal files give no diff', () => {
    const a = file({
      'oee/Extruder1/2026-11-03/availability': '0.912',
      'downtime/Extruder1/2026-11-03/seconds': 7200,
    });
    const b = file({
      'oee/Extruder1/2026-11-03/availability': '0.913',
      'statement/BAG1/2026-11-03/actual': '640.000',
    });
    expect(diffFigures(a, a)).toEqual([]);
    expect(diffFigures(a, b).map((d) => d.key)).toEqual([
      'downtime/Extruder1/2026-11-03/seconds',
      'oee/Extruder1/2026-11-03/availability',
      'statement/BAG1/2026-11-03/actual',
    ]);
  });

  it('compares decimal strings as strings and keeps a null apart from an absent figure', () => {
    const diffs = diffFigures(
      file({ 'r/a': '41.530', 'r/b': null, 'r/c': 1 }),
      file({ 'r/a': '41.53', 'r/c': '1' }),
    );
    expect(diffs).toEqual([
      { key: 'r/a', before: '41.530', after: '41.53' },
      { key: 'r/b', before: null, after: undefined },
      { key: 'r/c', before: 1, after: '1' },
    ]);
  });
});

describe('parseBaselineFile', () => {
  it('reads a baseline file and refuses a figure that is not a plain value', () => {
    const good = file({ 'r/a': '1' });
    expect(parseBaselineFile(JSON.stringify(good), 'good.json')).toEqual(good);
    const bad = JSON.stringify({ ...good, figures: { 'r/a': { x: 1 } } });
    expect(() => parseBaselineFile(bad, 'bad.json')).toThrow(
      'bad.json: figure r/a is not a string, number, boolean or null',
    );
  });
});
