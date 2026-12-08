import { PeriodWarning } from './entities/production-period.entity';
import {
  ProductEvidence,
  RunningProductSpan,
  runningProductSpans,
} from './product-evidence';
import type { DesiredSlice, ProfileRow, SlicePlan } from './slice-plan';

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

const inForceAt = (p: ProfileRow, at: Date) =>
  p.effectiveFrom <= at && (p.effectiveTo === null || p.effectiveTo > at);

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
 * A slice of the evidence product over the span: its in-force profile (none → `no_profile` for the span), and the
 * plan period it displaces (warning `running_product_differs_from_plan`) when the plan names another product.
 */
export function evidenceSlice(
  period: PeriodWindow,
  span: EvidenceSpan,
  displaced: DesiredSlice | null,
  context: { profiles: readonly ProfileRow[]; warnings: PeriodWarning[] },
): DesiredSlice {
  const profile = context.profiles.find(
    (p) =>
      p.unitId === period.unitId &&
      p.productId === span.productId &&
      inForceAt(p, span.from),
  );
  const detail = { productId: span.productId, from: span.from.toISOString() };
  if (!profile) {
    context.warnings.push({
      code: 'no_profile',
      message: 'no approved production profile for the running product',
      detail,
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
