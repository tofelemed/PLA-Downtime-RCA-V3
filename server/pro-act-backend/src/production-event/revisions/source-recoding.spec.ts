import { EntityManager } from 'typeorm';
import { ProductionEvent } from '../production-event.entity';
import { appendCoding, writeEvent } from './revision-store';
import {
  applySourceRecodingIn,
  isSourceOwnedCoding,
  recodingPlanOf,
  SourceRecoding,
} from './source-recoding';

jest.mock('./revision-store', () => ({
  writeEvent: jest.fn(),
  appendCoding: jest.fn(),
}));

const writeEventMock = writeEvent as jest.MockedFunction<typeof writeEvent>;
const appendCodingMock = appendCoding as jest.MockedFunction<
  typeof appendCoding
>;

const SPLIT_1 = [
  { reasonCodeId: 'r-mech', weight: '0.80136986' },
  { reasonCodeId: 'r-speed', weight: '0.19863014' },
];
const SPLIT_3 = [
  { reasonCodeId: 'r-mech', weight: '0.91406250' },
  { reasonCodeId: 'r-speed', weight: '0.08593750' },
];

/** A gateway stop the source coded on create (baseline coding by the connector, nobody touched it since). */
const sourceCoded = (change: Record<string, unknown> = {}): ProductionEvent =>
  ({
    id: 'event-1',
    tenantId: 'tenant-1',
    unitId: 'unit-1',
    source: 'MQTT',
    sourceKind: 'source',
    eventType: 'ProductionLoss',
    startTime: new Date('2026-11-03T12:05:03Z'),
    endTime: new Date('2026-11-03T12:40:00Z'),
    physicalType: 'downtime',
    scheduleClass: 'unplanned',
    oeeComponent: 'availability',
    impactMode: 'fractional',
    impactFraction: 0.4,
    reasonCodeId: 'r-mech',
    reasonWeights: null,
    rcaId: null,
    investigationPending: false,
    physicalState: 'closed',
    codingState: 'coded',
    rcaState: 'none',
    verifiedBy: null,
    verifiedAt: null,
    validatedBy: null,
    validatedAt: null,
    userOverrides: {},
    currentCodingRevision: 1,
    currentSourceRevision: 2,
    ...change,
  }) as unknown as ProductionEvent;

const recoding = (change: Partial<SourceRecoding> = {}): SourceRecoding => ({
  reasonCodeId: 'r-mech',
  reasonWeights: null,
  ...change,
});

/** Owner decision N1: a later source revision re-codes coding the source itself set; a person's coding never. */
describe('isSourceOwnedCoding', () => {
  it('is the source own coding while no person coded, edited, split or verified the event', () => {
    expect(isSourceOwnedCoding(sourceCoded(), false)).toBe(true);
  });

  it.each([
    ['a person wrote a coding revision', sourceCoded(), true],
    [
      'a supervisor verified it',
      sourceCoded({ verifiedBy: 'u-sara', verifiedAt: new Date() }),
      false,
    ],
    [
      'maintenance validated it',
      sourceCoded({ validatedBy: 'u-farid', validatedAt: new Date() }),
      false,
    ],
    [
      'a person overrode a source field',
      sourceCoded({ userOverrides: { endTime: 3 } }),
      false,
    ],
    [
      'a split replaced it',
      sourceCoded({ physicalState: 'superseded' }),
      false,
    ],
  ] as const)('is a person own once %s', (_name, event, personCoded) => {
    expect(isSourceOwnedCoding(event, personCoded)).toBe(false);
  });
});

describe('recodingPlanOf', () => {
  it('replaces a source-set split with the new one, the primary reason the largest weight', () => {
    const event = sourceCoded({ reasonWeights: SPLIT_1 });
    const plan = recodingPlanOf(
      event,
      recoding({ reasonCodeId: 'r-mech', reasonWeights: SPLIT_3 }),
      true,
    );
    expect(plan.fields).toEqual(['reasonWeights']);
    expect(plan.patch).toEqual({
      reasonCodeId: 'r-mech',
      reasonWeights: SPLIT_3,
    });
  });

  it('replaces the reason code, the schedule class and the capacity loss of a source-owned stop', () => {
    const plan = recodingPlanOf(
      sourceCoded(),
      recoding({
        reasonCodeId: 'r-screen',
        scheduleClass: 'planned',
        impactFraction: 0.25,
      }),
      true,
    );
    expect(plan.fields).toEqual([
      'reasonCodeId',
      'scheduleClass',
      'impactFraction',
    ]);
    expect(plan.patch).toMatchObject({
      reasonCodeId: 'r-screen',
      reasonWeights: null,
      scheduleClass: 'planned',
      impactFraction: 0.25,
    });
  });

  it('changes nothing a person coded: not the reason, the schedule class nor the capacity loss', () => {
    const plan = recodingPlanOf(
      sourceCoded(),
      recoding({
        reasonCodeId: 'r-screen',
        scheduleClass: 'planned',
        impactFraction: 0.25,
      }),
      false,
    );
    expect(plan).toEqual({ fields: [], patch: {} });
  });

  it('codes an event nobody has coded yet, even when it is not the source own (06 §3.2)', () => {
    const uncoded = sourceCoded({
      reasonCodeId: null,
      codingState: 'uncoded',
    });
    const plan = recodingPlanOf(
      uncoded,
      recoding({ reasonCodeId: 'r-screen', scheduleClass: 'planned' }),
      false,
    );
    expect(plan.fields).toEqual(['reasonCodeId']);
    expect(plan.patch).toEqual({
      reasonCodeId: 'r-screen',
      reasonWeights: null,
    });
  });

  it.each(['superseded', 'retracted'] as const)(
    'never codes a %s event, even an uncoded one',
    (physicalState) => {
      const lineage = sourceCoded({
        reasonCodeId: null,
        codingState: 'uncoded',
        physicalState,
      });
      expect(
        recodingPlanOf(lineage, recoding({ reasonCodeId: 'r-screen' }), true)
          .fields,
      ).toEqual([]);
    },
  );

  it('never codes an uncoded stop a person put under investigation', () => {
    const pending = sourceCoded({
      reasonCodeId: null,
      codingState: 'uncoded',
      investigationPending: true,
    });
    expect(
      recodingPlanOf(pending, recoding({ reasonCodeId: 'r-screen' }), false)
        .fields,
    ).toEqual([]);
  });

  it('a revision without a resolved reason never uncodes the event', () => {
    expect(
      recodingPlanOf(sourceCoded(), recoding({ reasonCodeId: null }), true),
    ).toEqual({ fields: [], patch: {} });
  });

  it('the same coding again is no change; an unstated capacity loss is left alone', () => {
    expect(
      recodingPlanOf(
        sourceCoded(),
        recoding({ scheduleClass: 'unplanned', impactFraction: 0.4 }),
        true,
      ).fields,
    ).toEqual([]);
    expect(
      recodingPlanOf(
        sourceCoded(),
        recoding({ impactFraction: undefined }),
        true,
      ).fields,
    ).toEqual([]);
  });

  it('compares the capacity loss as a number (numeric columns arrive as text)', () => {
    const event = sourceCoded({ impactFraction: '0.40' as unknown as number });
    expect(
      recodingPlanOf(event, recoding({ impactFraction: 0.4 }), true).fields,
    ).toEqual([]);
  });

  it('keeps a schedule class a person overrode', () => {
    const event = sourceCoded({ userOverrides: { scheduleClass: 2 } });
    expect(
      recodingPlanOf(event, recoding({ scheduleClass: 'planned' }), true)
        .fields,
    ).toEqual([]);
  });
});

describe('applySourceRecodingIn', () => {
  let findOne: jest.Mock;
  let manager: EntityManager;

  beforeEach(() => {
    jest.clearAllMocks();
    findOne = jest.fn().mockResolvedValue(null);
    manager = {
      getRepository: () => ({ findOne }),
    } as unknown as EntityManager;
    writeEventMock.mockImplementation((_m, _id, columns) =>
      Promise.resolve({
        ...sourceCoded({ reasonWeights: SPLIT_1 }),
        ...columns,
      }),
    );
  });

  it('re-codes the source own split as the connector: one more coding revision, no user override', async () => {
    const event = sourceCoded({ reasonWeights: SPLIT_1 });
    const updated = await applySourceRecodingIn(manager, event, {
      recoding: recoding({ reasonCodeId: 'r-mech', reasonWeights: SPLIT_3 }),
      sourceRevision: 3,
    });
    expect(updated.reasonWeights).toEqual(SPLIT_3);
    const columns = writeEventMock.mock.calls[0][2];
    expect(columns).toMatchObject({
      reasonWeights: SPLIT_3,
      currentCodingRevision: 2,
      codingState: 'coded',
    });
    expect(columns).not.toHaveProperty('userOverrides');
    expect(appendCodingMock).toHaveBeenCalledWith(
      manager,
      updated,
      expect.objectContaining({
        revision: 2,
        actor: { id: null, kind: 'connector' },
        overridesSourceRevision: null,
        reason: expect.stringMatching(/source revision 3/) as unknown,
        oldValues: { reasonWeights: SPLIT_1 },
        newValues: { reasonWeights: SPLIT_3 },
      }),
    );
  });

  it('leaves coding a person entered alone (one look-up of their coding revisions, no write)', async () => {
    findOne.mockResolvedValue({ id: 'coding-2' });
    const event = sourceCoded({ reasonWeights: SPLIT_1 });
    const result = await applySourceRecodingIn(manager, event, {
      recoding: recoding({ reasonWeights: SPLIT_3 }),
      sourceRevision: 3,
    });
    expect(result).toBe(event);
    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ eventId: 'event-1' }) as unknown,
      }),
    );
    expect(writeEventMock).not.toHaveBeenCalled();
    expect(appendCodingMock).not.toHaveBeenCalled();
  });

  it('clears the verification only when the coding actually changes', async () => {
    const verifiedPending = sourceCoded({
      reasonCodeId: null,
      codingState: 'uncoded',
      verifiedBy: 'u-sara',
      verifiedAt: new Date(),
    });
    await applySourceRecodingIn(manager, verifiedPending, {
      recoding: recoding({ reasonCodeId: 'r-screen' }),
      sourceRevision: 2,
    });
    expect(writeEventMock.mock.calls[0][2]).toMatchObject({
      reasonCodeId: 'r-screen',
      verifiedBy: null,
      verifiedAt: null,
    });
    writeEventMock.mockClear();
    const unchanged = sourceCoded({ verifiedBy: null });
    await expect(
      applySourceRecodingIn(manager, unchanged, {
        recoding: recoding(),
        sourceRevision: 2,
      }),
    ).resolves.toBe(unchanged);
    expect(writeEventMock).not.toHaveBeenCalled();
  });

  it('a source-owned coded stop and a revision without a reason or a stated class: no change, no coding row, no verification reset', async () => {
    const event = sourceCoded({ verifiedBy: null });
    await expect(
      applySourceRecodingIn(manager, event, {
        recoding: { reasonCodeId: null, reasonWeights: null },
        sourceRevision: 2,
      }),
    ).resolves.toBe(event);
    expect(event.scheduleClass).toBe('unplanned');
    expect(writeEventMock).not.toHaveBeenCalled();
    expect(appendCodingMock).not.toHaveBeenCalled();
  });

  it('a stated schedule class re-codes a source-owned stop', async () => {
    const updated = await applySourceRecodingIn(manager, sourceCoded(), {
      recoding: recoding({ scheduleClass: 'planned' }),
      sourceRevision: 2,
    });
    expect(updated.scheduleClass).toBe('planned');
    expect(appendCodingMock).toHaveBeenCalledWith(
      manager,
      updated,
      expect.objectContaining({
        newValues: expect.objectContaining({
          scheduleClass: 'planned',
        }) as unknown,
      }),
    );
  });

  it('does nothing without a recoding (PI and legacy deliveries)', async () => {
    const event = sourceCoded();
    await expect(
      applySourceRecodingIn(manager, event, {
        recoding: undefined,
        sourceRevision: 2,
      }),
    ).resolves.toBe(event);
    expect(findOne).not.toHaveBeenCalled();
  });
});
