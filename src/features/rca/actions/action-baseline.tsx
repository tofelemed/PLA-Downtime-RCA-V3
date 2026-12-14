import type { RcaActionView } from '@/api/v2/types/rca';
import type { RcaActionBaseline } from '@/api/v2/types/rca-workflow';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_BASELINE_METRIC_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { useRcaFormat } from '../use-rca-format';
import { BaselineCorrection } from './baseline-correction';
import { ExposureCoverage } from './exposure-coverage';
import { plural } from '@/features/ux-kit/format/plural';
import { criteriaSourceText } from '../model/rca-labels';
import { hasCorrection, resultsBaselineText } from '../model/baseline-in-force';

/** `policyVersion`: the version the server names for the thresholds (frozen with them, else in force then). */
function Criteria({ baseline, policyVersion }: { baseline: RcaActionBaseline; policyVersion: number | undefined }) {
  const { number, percent } = useNumberFormat();
  const criteria = baseline.criteria;
  if (!criteria) return null;
  return (
    <p className="text-xs text-muted-foreground" data-testid="baseline-criteria">
      Effective when the same-mode rate falls by at least {percent(criteria.requiredReduction * 100)} over at least{' '}
      {number(criteria.minExposureHours)} run hours{criteria.zeroRepeat ? '; any repeat counts as not effective (high consequence)' : ''}.{' '}
      <span data-testid="baseline-criteria-source">{criteriaSourceText(policyVersion ?? criteria.policyVersion)}</span>
    </p>
  );
}

/** The baseline the server counted, in words, with its exposure coverage (CA3). */
export function BaselineCounted({ baseline }: { baseline: RcaActionBaseline }) {
  const { shortDay } = useRcaFormat();
  const { decimal, number } = useNumberFormat();
  const metric = labelOf(RCA_BASELINE_METRIC_LABELS, baseline.metric).toLowerCase();
  const span = baseline.window;
  if (!span) {
    return (
      <>
        baseline {decimal(baseline.value, 2)} {metric} over {number(baseline.windowDays)} days ({baseline.declared ? 'typed before baselines were counted from history' : 'counted from history'})
      </>
    );
  }
  return (
    <>
      baseline counted from history ({shortDay(span.from)} – {shortDay(span.to)}): {plural(span.incidents, 'same-mode incident', 'same-mode incidents', number)}, <DurationText seconds={span.downtimeSeconds} /> downtime,{' '}
      {/* run seconds of the server's exposure window shown in hours (a unit change, no business figure) */}
      {number(Number(span.exposureSeconds) / 3600)} {span.exposureBasis === 'standby_running_time' ? 'running hours of the standby equipment' : 'known run hours'}
      <ExposureCoverage window={span} />
    </>
  );
}

/** Which baseline the verdict and the realized difference were worked out from, once a correction exists (owner, 14 Nov 2026). */
export function ResultsBaseline({ action, baseline }: { action: RcaActionView; baseline: RcaActionBaseline }) {
  const text = hasCorrection(baseline) ? resultsBaselineText(action.postAction) : null;
  if (!text) return null;
  return (
    <p className="text-xs text-muted-foreground" data-testid="results-baseline">
      {text}
    </p>
  );
}

/**
 * The baseline the server counted (CA3: same assets and failure mode over run time), the acceptance
 * criteria frozen with it and the correction workflow. No browser-typed baseline exists any more.
 */
export function ActionBaseline({ action }: { action: RcaActionView }) {
  const baseline = action.baseline;
  if (!baseline) return <p className="text-sm text-muted-foreground">No baseline: this action is not verified.</p>;
  return (
    <div className="space-y-1" data-testid="action-baseline">
      <p className="text-sm">
        <BaselineCounted baseline={baseline} />
      </p>
      <Criteria baseline={baseline} policyVersion={action.baselinePolicyVersion ?? undefined} />
      <BaselineCorrection action={action} baseline={baseline} />
      <ResultsBaseline action={action} baseline={baseline} />
    </div>
  );
}
