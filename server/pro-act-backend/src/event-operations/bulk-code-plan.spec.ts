import {
  ConflictException,
  NotFoundException,
  PreconditionFailedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ProductionEvent } from '../production-event/production-event.entity';
import {
  affectedWindows,
  assertAssetUnit,
  classifyItems,
  codingChanged,
  codingPatch,
  codingSnapshot,
  excludeUnusableCodes,
  rejectExclusions,
} from './bulk-code-plan';

const at = (time: string): Date => new Date(`2026-10-08T${time}:00.000Z`);

function event(id: string, extra: Partial<ProductionEvent> = {}) {
  return {
    id,
    unitId: 'u1',
    rowVersion: 1,
    startTime: at('10:00'),
    endTime: at('11:00'),
    physicalType: 'downtime',
    scheduleClass: 'unknown',
    oeeComponent: 'availability',
    impactMode: 'full_stop',
    physicalState: 'closed',
    codingState: 'uncoded',
    rcaState: 'none',
    source: 'Manual',
    ...extra,
  } as ProductionEvent;
}

describe('classifyItems (DT10 preview rules)', () => {
  it('excludes unknown, repeated, superseded, retracted and stale items', () => {
    const events = [
      event('a'),
      event('s', { physicalState: 'superseded' }),
      event('r', { physicalState: 'retracted' }),
      event('v', { rowVersion: 4 }),
    ];
    const result = classifyItems(
      [
        { eventId: 'a', expectedVersion: 1 },
        { eventId: 'x', expectedVersion: 1 },
        { eventId: 'a', expectedVersion: 1 },
        { eventId: 's', expectedVersion: 1 },
        { eventId: 'r', expectedVersion: 1 },
        { eventId: 'v', expectedVersion: 1 },
      ],
      events,
    );
    expect(result.eligible.map(({ event: e }) => e.id)).toEqual(['a']);
    expect(result.exclusions).toEqual([
      { eventId: 'x', reason: 'not_found' },
      { eventId: 'a', reason: 'duplicate' },
      { eventId: 's', reason: 'superseded' },
      { eventId: 'r', reason: 'retracted' },
      { eventId: 'v', reason: 'stale_version', currentVersion: 4 },
    ]);
  });
});

describe('rejectExclusions (atomic apply)', () => {
  it.each([
    ['not_found', NotFoundException],
    ['superseded', ConflictException],
    ['retracted', ConflictException],
    ['stale_version', PreconditionFailedException],
    ['duplicate', UnprocessableEntityException],
  ] as const)('%s → %p', (reason, type) => {
    expect(() => rejectExclusions([{ eventId: 'e', reason }])).toThrow(type);
  });

  it('accepts a batch without exclusions; 404 wins over 412', () => {
    expect(() => rejectExclusions([])).not.toThrow();
    expect(() =>
      rejectExclusions([
        { eventId: 'a', reason: 'stale_version' },
        { eventId: 'b', reason: 'not_found' },
      ]),
    ).toThrow(NotFoundException);
  });
});

describe('codingPatch', () => {
  it('codes the event and applies the reason defaults the caller did not set', () => {
    const patch = codingPatch(
      event('a'),
      { reasonCodeId: 'r1', oeeComponent: 'performance' },
      {
        scheduleClass: {
          value: 'unplanned',
          source: 'code_default',
          ruleId: null,
          ruleVersion: null,
        },
        impactCodeId: {
          value: 'i1',
          source: 'code_rule',
          ruleId: 'rule',
          ruleVersion: 2,
        },
      },
    );
    expect(patch).toMatchObject({
      reasonCodeId: 'r1',
      codingState: 'coded',
      scheduleClass: 'unplanned',
      oeeComponent: 'performance',
      impactCodeId: 'i1',
      status: 'Coded',
    });
    expect(patch.classificationBasis?.scheduleClass?.source).toBe(
      'code_default',
    );
  });

  it('never replaces an existing impact code with a default', () => {
    const patch = codingPatch(
      event('a', { impactCodeId: 'kept' }),
      { reasonCodeId: 'r1' },
      {
        impactCodeId: {
          value: 'i1',
          source: 'code_default',
          ruleId: null,
          ruleVersion: null,
        },
      },
    );
    expect(patch.impactCodeId).toBeUndefined();
  });
});

describe('affectedWindows', () => {
  it('merges intervals per unit and leaves running windows open', () => {
    const windows = affectedWindows([
      event('a'),
      event('b', { startTime: at('10:30'), endTime: at('11:30') }),
      event('c', { startTime: at('13:00'), endTime: undefined }),
      event('d', { unitId: 'u2' }),
    ]);
    expect(windows).toEqual([
      {
        unitId: 'u1',
        from: at('10:00').toISOString(),
        to: at('11:30').toISOString(),
      },
      { unitId: 'u1', from: at('13:00').toISOString(), to: null },
      {
        unitId: 'u2',
        from: at('10:00').toISOString(),
        to: at('11:00').toISOString(),
      },
    ]);
  });
});

describe('bulk asset and investigation flag (UX A-1 / E-3)', () => {
  it('writes the asset and the investigation flag when given, and leaves them otherwise', () => {
    const patch = codingPatch(
      event('a'),
      { assetId: 'asset-1', investigationPending: true },
      {},
    );
    expect(patch).toMatchObject({
      assetId: 'asset-1',
      investigationPending: true,
    });
    const untouched = codingPatch(event('a'), { scheduleClass: 'planned' }, {});
    expect(untouched).not.toHaveProperty('assetId');
    expect(untouched).not.toHaveProperty('investigationPending');
  });

  it('clears the investigation flag with false', () => {
    const patch = codingPatch(
      event('a', { investigationPending: true }),
      { investigationPending: false },
      {},
    );
    expect(patch.investigationPending).toBe(false);
  });

  it('shows asset and flag in the preview snapshot', () => {
    expect(
      codingSnapshot(event('a', { assetId: 'x', investigationPending: true })),
    ).toMatchObject({ assetId: 'x', investigationPending: true });
    expect(codingSnapshot(event('b'))).toMatchObject({
      assetId: null,
      investigationPending: false,
    });
  });

  it('accepts an asset of every event unit and refuses another unit or an unknown asset (422)', () => {
    const events = [event('a'), event('b', { unitId: 'u2' })];
    expect(() => assertAssetUnit([events[0]], { unitId: 'u1' })).not.toThrow();
    for (const asset of [{ unitId: 'u1' }, null]) {
      try {
        assertAssetUnit(events, asset);
        throw new Error('expected a refusal');
      } catch (error) {
        expect(error).toBeInstanceOf(UnprocessableEntityException);
        const body = (error as UnprocessableEntityException).getResponse();
        expect(body).toMatchObject({ code: 'INVALID_REFERENCE' });
      }
    }
    try {
      assertAssetUnit(events, { unitId: 'u1' });
    } catch (error) {
      const body = (error as UnprocessableEntityException).getResponse();
      expect(body).toMatchObject({ details: { eventIds: ['b'] } });
    }
  });
});

describe('codingChanged (QA audit F5: a preview counts real changes only)', () => {
  it('is false when the codes leave the coding as it was, true when any part differs', () => {
    const stop = event('a', { scheduleClass: 'unplanned' });
    const before = codingSnapshot(stop);
    const same = codingSnapshot({
      ...stop,
      ...codingPatch(stop, { scheduleClass: 'unplanned' }, {}),
    });
    expect(codingChanged(before, same)).toBe(false);
    const planned = codingSnapshot({
      ...stop,
      ...codingPatch(stop, { scheduleClass: 'planned' }, {}),
    });
    expect(codingChanged(before, planned)).toBe(true);
    expect(
      codingChanged(before, { ...before, investigationPending: true }),
    ).toBe(true);
  });
});

describe('weighted reasons in bulk coding (D-T5)', () => {
  const split = [
    { reasonCodeId: 'r1', weight: '0.60000000' },
    { reasonCodeId: 'r2', weight: '0.40000000' },
  ];

  it('writes the split with its primary and shows it in the snapshot', () => {
    const columns = codingPatch(
      event('a'),
      { reasonCodeId: 'r1', reasonWeights: split },
      {},
    );
    expect(columns).toMatchObject({ reasonCodeId: 'r1', reasonWeights: split });
    const before = codingSnapshot(event('a'));
    const after = codingSnapshot({ ...event('a'), ...columns });
    expect(after.reasonWeights).toEqual(split);
    expect(codingChanged(before, after)).toBe(true);
    expect(
      codingChanged(after, codingSnapshot({ ...event('a'), ...columns })),
    ).toBe(false);
  });

  it('removes a stored split when another reason is coded, keeps it for the same primary', () => {
    const weighted = event('w', { reasonCodeId: 'r1', reasonWeights: split });
    expect(codingPatch(weighted, { reasonCodeId: 'r9' }, {})).toMatchObject({
      reasonWeights: null,
    });
    expect(
      'reasonWeights' in codingPatch(weighted, { reasonCodeId: 'r1' }, {}),
    ).toBe(false);
  });
});

describe('reason codes usable at each event start (7.6, D-P7-5)', () => {
  const facts = (id: string, patch: Record<string, unknown> = {}) => ({
    id,
    isActive: true,
    effectiveFrom: null,
    effectiveTo: null,
    updatedAt: at('00:00'),
    hasActiveChild: false,
    ...patch,
  });
  const classified = (...events: ProductionEvent[]) =>
    classifyItems(
      events.map((e) => ({ eventId: e.id, expectedVersion: 1 })),
      events,
    );

  it('a code that starts after one stop excludes that stop only, as reason_code_not_usable', () => {
    const early = event('early');
    const late = event('late', {
      startTime: at('14:00'),
      endTime: at('15:00'),
    });
    const result = excludeUnusableCodes(
      classified(early, late),
      { reasonCodeId: 'new' },
      [facts('new', { effectiveFrom: at('12:00') })],
    );
    expect(result.eligible.map(({ event: e }) => e.id)).toEqual(['late']);
    expect(result.exclusions).toEqual([
      { eventId: 'early', reason: 'reason_code_not_usable' },
    ]);
  });

  it('a parent code in a split excludes every stop; a stop already coded with the code is not checked', () => {
    const coded = event('coded', { reasonCodeId: 'mech' });
    const result = excludeUnusableCodes(
      classified(event('a'), coded),
      {
        reasonCodeId: 'mech',
        reasonWeights: [
          { reasonCodeId: 'mech', weight: '0.5' },
          { reasonCodeId: 'leaf', weight: '0.5' },
        ],
      },
      [facts('mech', { hasActiveChild: true }), facts('leaf')],
    );
    expect(result.exclusions.map((x) => x.eventId)).toEqual(['a']);
    expect(result.eligible.map(({ event: e }) => e.id)).toEqual(['coded']);
  });

  it('the atomic apply refuses a batch with such a stop (422 REASON_CODE_NOT_USABLE with the event ids)', () => {
    let thrown: unknown;
    try {
      rejectExclusions([
        { eventId: 'early', reason: 'reason_code_not_usable' },
      ]);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(UnprocessableEntityException);
    expect(
      (thrown as UnprocessableEntityException).getResponse(),
    ).toMatchObject({
      code: 'REASON_CODE_NOT_USABLE',
      details: { exclusions: [{ eventId: 'early' }] },
    });
  });
});
