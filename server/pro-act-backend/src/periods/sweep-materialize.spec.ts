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

/** A sweep over units `a` and `b`; `answer` is what materializing a request creates, or throws. */
function sweep(answer: (request: MaterializeRequest) => number) {
  const asked: Array<{ units: string[] | null; from: string }> = [];
  const materializer = {
    materialize: (_: EntityManager, request: MaterializeRequest) => {
      asked.push({ units: request.unitIds, from: request.from.toISOString() });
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
    query: () => Promise.resolve([{ unit_id: 'a' }, { unit_id: 'b' }]),
  } as unknown as DataSource;
  return {
    asked,
    run: () => materializeForSweep({ dataSource, materializer }, WINDOW),
  };
}

describe('materializeForSweep: one refused period never holds back the rest of the plant', () => {
  it('reads the plant once while no rule refuses', async () => {
    const { run, asked } = sweep(() => 5);
    expect(await run()).toEqual({ created: 5, refusals: [] });
    expect(asked).toHaveLength(1);
  });

  it('after a refusal reads unit by unit, and the refused unit again from its rule start', async () => {
    const { run, asked } = sweep(({ unitIds, from }) => {
      const covered = unitIds?.[0] === 'b' || from >= RULE;
      if (!covered) throw gap(FROM, RULE);
      return unitIds?.[0] === 'b' ? 3 : 1;
    });
    const result = await run();
    expect(result.created).toBe(4);
    expect(result.refusals).toEqual([
      expect.stringContaining('Source priority: the approved version applies'),
    ]);
    expect(asked).toEqual([
      { units: null, from: FROM.toISOString() },
      { units: ['a'], from: FROM.toISOString() },
      { units: ['a'], from: RULE.toISOString() },
      { units: ['b'], from: FROM.toISOString() },
    ]);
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

  it('never loops on a rule that starts no later than the asked window', async () => {
    const { run, asked } = sweep(() => {
      throw gap(FROM, FROM);
    });
    expect((await run()).created).toBe(0);
    expect(asked).toHaveLength(3);
  });

  it('throws any other failure', async () => {
    await expect(
      sweep(() => {
        throw new Error('connection lost');
      }).run(),
    ).rejects.toThrow('connection lost');
  });
});
