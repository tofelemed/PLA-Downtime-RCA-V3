import { PeriodWarning } from './entities/production-period.entity';
import {
  ProductEvidence,
  RunningProductSpan,
  runningProductSpans,
} from './product-evidence';
import type { DesiredSlice, ProfileRow, SlicePlan } from './slice-plan';
import { isProfile, productProfileOf } from './slice-profile';

/** Plan-period warning of a slice whose running product is not the planned one (5.3b, P03). */
export const RUNNING_PRODUCT_DIFFERS = 'running_product_differs_from_plan';

interface PeriodWindow {
  unitId: string;
  utcStart: Date;
  utcEnd: Date;
}

interface EvidenceSpan {
  from: Date;
  to: Date;
  productId: string;
  source: NonNullable<RunningProductSpan['source']>;
}

/** The slice cut to the span; null when they do not overlap. */
function clipped(
  slice: DesiredSlice,
  span: { from: Date; to: Date },
): DesiredSlice | null {
  const from = Math.max(slice.windowFrom.getTime(), span.from.getTime());
  const to = Math.min(slice.windowTo.getTime(), span.to.getTime());
  if (from >= to) return null;
  return { ...slice, windowFrom: new Date(from), windowTo: new Date(to) };
}

/**
 * A slice of the evidence product over the span: its in-force profile by the default-profile rule (`normal` preferred,
 * P08; none → `no_profile`, several other modes → `ambiguous_operating_mode` for the span), and the
 * plan period it displaces (warning `running_product_differs_from_plan`) when the plan names another product.
 */
export function evidenceSlice(
  period: PeriodWindow,
  span: EvidenceSpan,
  displaced: DesiredSlice | null,
  context: { profiles: readonly ProfileRow[]; warnings: PeriodWarning[] },
): DesiredSlice {
  const choice = productProfileOf(
    context.profiles,
    { unitId: period.unitId, productId: span.productId },
    span.from,
  );
  const profile = isProfile(choice) ? choice : undefined;
  const detail = { productId: span.productId, from: span.from.toISOString() };
  if (!isProfile(choice)) {
    const noProfile = choice.code === 'no_profile';
    context.warnings.push({
      code: choice.code,
      message: noProfile
        ? 'no approved production profile for the running product'
        : choice.message,
      detail: { ...choice.detail, ...detail },
    });
  }
  if (displaced?.planPeriodId) {
    context.warnings.push({
      code: RUNNING_PRODUCT_DIFFERS,
      message:
        'the running product differs from the plan; the planned target stays on its plan period',
      detail: {
        ...detail,
        plannedProductId: displaced.productId,
        planPeriodId: displaced.planPeriodId,
      },
    });
  }
  return {
    productId: span.productId,
    profileId: profile?.id ?? null,
    planPeriodId: displaced?.planPeriodId ?? null,
    source: span.source,
    windowFrom: span.from,
    windowTo: span.to,
    campaignFrom: null,
    campaignTo: null,
    quantityUom: profile?.quantityUom ?? displaced?.quantityUom ?? null,
    pinnedPolicyId: profile?.actualsPolicyId ?? null,
  };
}

/** The slices of one span: the plan's own (clipped) without evidence or of the running product, else an evidence slice. */
function slicesOfSpan(
  period: PeriodWindow,
  span: RunningProductSpan,
  base: readonly DesiredSlice[],
  context: { profiles: readonly ProfileRow[]; warnings: PeriodWarning[] },
): DesiredSlice[] {
  const inSpan = base.flatMap((s) => clipped(s, span) ?? []);
  if (span.productId === null || span.source === null) return inSpan;
  const own = inSpan.filter((s) => s.productId === span.productId);
  if (own.length > 0) return own;
  const evidence = { ...span, productId: span.productId, source: span.source };
  return [evidenceSlice(period, evidence, inSpan[0] ?? null, context)];
}

/**
 * 5.3b (P03): evidence of the running product cuts the plan's slices. Where evidence names a product, the plan slice
 * of that product is kept (clipped); otherwise the span gets a slice of the evidence product on the displaced plan
 * period. Parts without evidence keep the plan's slices.
 */
export function applyEvidence(
  period: PeriodWindow,
  base: SlicePlan,
  profiles: readonly ProfileRow[],
  evidence: readonly ProductEvidence[],
): SlicePlan {
  if (evidence.length === 0) return base;
  const window = { from: period.utcStart, to: period.utcEnd };
  const spans = runningProductSpans(window, evidence, null);
  if (spans.every((s) => s.productId === null)) return base;
  const warnings = [...base.warnings];
  const slices = spans.flatMap((span) =>
    slicesOfSpan(period, span, base.slices, { profiles, warnings }),
  );
  return { ...base, slices, warnings };
}
