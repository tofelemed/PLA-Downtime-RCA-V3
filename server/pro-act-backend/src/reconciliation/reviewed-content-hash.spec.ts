import {
  EXTRUDER1_STOP,
  EXTRUDER1_STOP_MARGIN_USD,
  HD5502_MARGIN_USD_PER_T,
  HDPE_USD_POLICY,
} from '../../test/fixtures/valuation/hdpe-usd';
import { Dec } from '../domain/actuals/decimal';
import { FX_FREE_REVIEW_FROM } from '../domain/valuation/valuation.types';
import { contentHashOf } from './reviewed-content';
import { keepsFxReviewShape, reviewedValuation } from './reviewed-valuation';
import { RevisionState } from './revision-state';

const SLICE = 's-day-3nov';
const PROFILE = 'profile-hd5502';

/**
 * Pinned on the code at the Phase 8 start (2af93e61), before 8.2a: the content hash of a run valued under 2.9.0.
 * It must never move — a revision submitted before 8.2a still approves (D-P8-6, review focus 4).
 */
const GOLDEN =
  '34100be20269a060f19435c350ca13e38df9dc27e76a36f50d741bc2a0ef4acf';

/** The Extruder1 stop line as a run stores it: 56 t × 150 USD/t = 8 400 USD, in the stored 2.9.0 shape. */
function storedStop(engineVersion: string): unknown {
  return {
    engineVersion,
    policyId: HDPE_USD_POLICY.id,
    policyVersion: HDPE_USD_POLICY.version,
    valuationDate: EXTRUDER1_STOP.start,
    seconds: null,
    roundingPolicy: 'stored_8dp_presentation_minor_units',
    views: [
      {
        view: 'contribution_margin',
        status: 'valued',
        reason: null,
        components: [
          {
            rateVersionId: 'm-hd5502',
            rateVersion: 1,
            from: EXTRUDER1_STOP.start,
            to: EXTRUDER1_STOP.end,
            currency: 'USD',
            unitValue: HD5502_MARGIN_USD_PER_T,
            quantity: EXTRUDER1_STOP.lostT,
            seconds: null,
            amount: EXTRUDER1_STOP_MARGIN_USD,
          },
        ],
        amounts: [
          {
            currency: 'USD',
            amount: EXTRUDER1_STOP_MARGIN_USD,
            reason: null,
            fxRateIds: [],
            native: true,
          },
        ],
      },
    ],
  };
}

function context(engineVersion: string): unknown {
  return {
    engineVersion,
    policy: HDPE_USD_POLICY,
    rates: [
      {
        id: 'm-hd5502',
        version: 1,
        ownerId: PROFILE,
        basis: 'contribution_margin',
        value: HD5502_MARGIN_USD_PER_T,
        currency: 'USD',
        perUom: 't',
        from: '2026-10-01T00:00:00Z',
        to: null,
      },
    ],
  };
}

function sliceReconciliation() {
  const zero = new Dec(0);
  return {
    sliceId: SLICE,
    uom: 't',
    target: new Dec(336),
    actual: new Dec(280),
    gap: new Dec(56),
    attributed: new Dec(56),
    declaredGain: zero,
    toleranceAdjustment: zero,
    unadjustedResidual: zero,
    residual: zero,
    overAccounted: zero,
    overproduction: zero,
    tolerance: zero,
    flags: [],
  };
}

/** A revision of the HDPE-TRAIN Day shift of 3 Nov whose run was valued under `engineVersion`. */
function hdpeRevisionState(engineVersion: string): RevisionState {
  const state = {
    period: {
      id: 'period-day-3nov',
      unitId: 'unit-extruder1',
      utcStart: new Date('2026-11-03T02:30:00Z'),
      utcEnd: new Date('2026-11-03T14:30:00Z'),
    },
    revision: { id: 'revision-1', revision: 1, supersedesId: null },
    run: {
      id: 'run-1',
      inputHash: 'input-hash',
      engineVersion: '2.9.0',
      policyVersions: { valuation_basis: 4 },
      inputFingerprint: 'fingerprint',
      actualsRunId: 'actuals-run-1',
      valuationContext: context(engineVersion),
    },
    lineSet: null,
    tolerance: { policyId: 'tolerance-1', version: 1, body: {} },
    actuals: [],
    totals: [],
    candidateLines: [
      {
        id: 'line-stop',
        autoKey: 'stop-extruder1',
        sliceId: SLICE,
        kind: 'availability',
        quantity: EXTRUDER1_STOP.lostT,
        basis: 'measured',
        reasonCodeId: null,
        impactCodeId: null,
        causeEventId: 'event-stop',
        valuation: storedStop(engineVersion),
      },
    ],
    reconciliation: {
      candidates: [
        {
          autoKey: 'stop-extruder1',
          sliceId: SLICE,
          state: 'accepted',
          effectiveQuantity: new Dec(EXTRUDER1_STOP.lostT),
        },
      ],
      slices: [sliceReconciliation()],
      lineFlags: [],
    },
    lines: [],
    slices: [
      {
        id: SLICE,
        profileId: PROFILE,
        productId: 'product-hd5502',
        windowFrom: new Date('2026-11-03T02:30:00Z'),
        windowTo: new Date('2026-11-03T14:30:00Z'),
      },
    ],
    eventSpans: new Map(),
  };
  return state as unknown as RevisionState;
}

describe('reviewed content of runs valued before and after Phase 8 (D-P8-6)', () => {
  it('a run valued before Phase 8 keeps its reviewed content and hash (review focus 4)', () => {
    const state = hdpeRevisionState('2.9.0');
    expect(contentHashOf(state)).toBe(GOLDEN);
    expect(reviewedValuation(state)).toMatchObject({
      fxPolicy: 'none',
      lines: [
        expect.objectContaining({
          views: [
            expect.objectContaining({
              amounts: [expect.objectContaining({ fxRateIds: [] })],
            }),
          ],
        }),
      ],
      slices: [
        expect.objectContaining({
          amount: EXTRUDER1_STOP_MARGIN_USD,
          nativeAmount: EXTRUDER1_STOP_MARGIN_USD,
          fxMissingLines: 0,
          fxRateIds: [],
        }),
      ],
    });
  });

  it('a run valued from FX_FREE_REVIEW_FROM has no FX key in its reviewed valuation and still values 8400 USD', () => {
    const valuation = reviewedValuation(hdpeRevisionState(FX_FREE_REVIEW_FROM));
    expect(JSON.stringify(valuation)).not.toMatch(
      /fxPolicy|fxRateIds|fxProvisional|fxMissingLines|nativeAmount/,
    );
    expect(valuation?.slices).toEqual([
      expect.objectContaining({
        currency: 'USD',
        amount: EXTRUDER1_STOP_MARGIN_USD,
      }),
    ]);
  });

  it('keepsFxReviewShape compares versions numerically', () => {
    expect([
      keepsFxReviewShape('2.9.0'),
      keepsFxReviewShape('2.10.0'),
      keepsFxReviewShape('2.9.10'),
      keepsFxReviewShape('1.12.3'),
      keepsFxReviewShape(FX_FREE_REVIEW_FROM),
    ]).toEqual([true, false, true, true, false]);
    expect(FX_FREE_REVIEW_FROM).toBe('2.10.0');
  });
});
