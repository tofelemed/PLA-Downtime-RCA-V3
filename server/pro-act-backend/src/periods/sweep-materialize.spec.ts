import { DataSource, EntityManager } from 'typeorm';
import { policyNotApproved } from '../policies/policy-errors';
import {
  MaterializeRequest,
  PeriodMaterializerService,
} from './period-materializer.service';
import { materializeForSweep } from './sweep-materialize';

const FROM = new Date('2026-12-09T09:00:00Z');
const TO = new Date('2026-12-11T09:00:00Z');
const RULE = new Date('2026-12-11T06:52:33Z');
const WINDOW = { tenantId: 'plant', from: FROM, to: TO };

const gap = (at: Date, appliesFrom: Date | null) =>
  policyNotApproved('source_authority', null, {
    at,
    appliesFrom,
    timeZone: 'Asia/Tehran',
  });

const SHIFTS = [
  '2026-12-09T10:30:00.000Z',
  '2026-12-09T18:30:00.000Z',
  '2026-12-10T02:30:00.000Z',
];
const [S1, S2, S3] = SHIFTS;

/** A sweep over units `a` and `b`; `answer` is what materializing a request creates, or throws. */
function sweep(answer: (request: MaterializeRequest) => number) {
  const asked: Array<{ units: string[] | null; from: string; to: string }> = [];
  const materializer = {
    materialize: (_: EntityManager, request: MaterializeRequest) => {
      const { unitIds: units, from, to } = request;
      asked.push({ units, from: from.toISOString(), to: to.toISOString() });
      return Promise.resolve().then(() => ({
        created: answer(request),
        skipped: 0,
        periodIds: [],
      }));
    },
  } as unknown as PeriodMaterializerService;
  const dataSource = {
    transaction: (work: (m: EntityManager) => unknown) =>
      work({} as EntityManager),
    query: (sql: string) =>
      Promise.resolve(
        sql.includes('shift_instances')
          ? SHIFTS.map((at) => ({ utc_start: new Date(at) }))
          : [{ unit_id: 'a' }, { unit_id: 'b' }],
      ),
  } as unknown as DataSource;
  return {
    asked,
    run: () => materializeForSweep({ dataSource, materializer }, WINDOW),
  };
}

/** Throws unless every shift start of the request is one of `covered`; else 1 per shift. */
function shiftsOf({ from, to }: MaterializeRequest, covered: string[]) {
  const starts = SHIFTS.filter(
    (at) => new Date(at) >= from && new Date(at) < to,
  );
  const missed = starts.find((at) => !covered.includes(at));
  if (missed) throw gap(new Date(missed), RULE);
  return starts.length;
}

describe('materializeForSweep: one refused period never holds back the rest of the plant', () => {
  it('reads the plant once while nothing goes wrong', async () => {
    const { run, asked } = sweep(() => 5);
    expect(await run()).toEqual({ created: 5, refusals: [], failures: [] });
    expect(asked).toHaveLength(1);
  });

  it('after a refusal reads unit by unit, and the refused unit shift by shift', async () => {
    const { run, asked } = sweep((request) =>
      request.unitIds?.[0] === 'b' ? 3 : shiftsOf(request, [S2, S3]),
    );
    const result = await run();
    expect(result.created).toBe(5);
    expect(result.failures).toEqual([]);
    expect(result.refusals).toEqual([
      expect.stringContaining('Source priority: the approved version applies'),
    ]);
    const [from, to] = [FROM.toISOString(), TO.toISOString()];
    expect(asked).toEqual([
      { units: null, from, to },
      { units: ['a'], from, to },
      { units: ['a'], from: S1, to: S2 },
      { units: ['a'], from: S2, to: S3 },
      { units: ['a'], from: S3, to },
      { units: ['b'], from, to },
    ]);
  });

  it('a gap in the middle of the window keeps the covered periods before it and after it', async () => {
    const { run } = sweep((request) =>
      request.unitIds?.[0] === 'b' ? 0 : shiftsOf(request, [S1, S3]),
    );
    expect((await run()).created).toBe(2);
  });

  it('a gap no later version ends keeps the covered periods before it', async () => {
    const { run } = sweep((request) => {
      if (request.unitIds?.[0] === 'b') return 0;
      if (request.to > new Date(S3)) throw gap(new Date(S3), null);
      return shiftsOf(request, [S1, S2]);
    });
    expect((await run()).created).toBe(2);
  });

  it('a plant with no approved version still creates nothing (N4)', async () => {
    const { run, asked } = sweep(() => {
      throw policyNotApproved('source_authority', null);
    });
    const result = await run();
    expect(result.created).toBe(0);
    expect(result.refusals).toEqual([
      expect.stringContaining('is not configured'),
    ]);
    expect(asked).toHaveLength(3);
  });

  it('another failure on one unit is reported, and loses neither the other units nor the refusals so far', async () => {
    const lost = new Error('bad row');
    const { run } = sweep((request) => {
      if (request.unitIds?.[0] === 'b') return 3;
      if (request.unitIds === null || request.from >= new Date(S2)) throw lost;
      throw gap(FROM, RULE);
    });
    const result = await run();
    expect(result.created).toBe(3);
    expect(result.refusals).toHaveLength(1);
    expect(result.failures).toEqual([{ unitId: 'a', error: lost }]);
  });
});
