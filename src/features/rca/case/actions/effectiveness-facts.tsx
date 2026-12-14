import type { RcaActionView } from '@/api/v2/types/rca';
import type { RcaActionBaseline, RcaEffectivenessCoverage } from '@/api/v2/types/rca-workflow';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ActionRealized } from '../../actions/action-realized';
import { ActionVerdictBadge } from '../../actions/action-verdict-badge';
import { ExposureCoverage } from '../../actions/exposure-coverage';
import { isRealizedVerifiable, NOT_VERIFIABLE, NO_VERDICT } from '../../model/action-verification';
import { Absent } from './fact-rows';

type Percent = ReturnType<typeof useNumberFormat>['percent'];

/** "after the action 2.4 % (minimum 95 %) · baseline 4.2 %": the state-data coverage the server reported with a verdict. */
export function coverageText(coverage: RcaEffectivenessCoverage | undefined, percent: Percent): string | null {
  if (!coverage) return null;
  const share = (value: string) => percent(Number(value) * 100, 1);
  const parts = [
    coverage.post === null ? null : `after the action ${share(coverage.post)} (minimum ${share(coverage.minimum)})`,
    coverage.baseline === null ? null : `baseline ${share(coverage.baseline)}`,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/** True when the coverage after the action is below the policy minimum (the card's one "!"). */
export const coverageBelowMinimum = (coverage: RcaEffectivenessCoverage | undefined): boolean =>
  Boolean(coverage && coverage.post !== null && Number(coverage.post) < Number(coverage.minimum));

/** "≥ 50 % fewer · ≥ 720 run h · policy v1": the thresholds frozen with the baseline; the rule itself is the card's "?". */
export function CriteriaText({ baseline, policyVersion }: { baseline: RcaActionBaseline; policyVersion: number | null | undefined }) {
  const { number, percent } = useNumberFormat();
  const criteria = baseline.criteria;
  if (!criteria) return <Absent>Not frozen yet</Absent>;
  const version = policyVersion ?? criteria.policyVersion;
  const parts = [`≥ ${percent(criteria.requiredReduction * 100)} fewer`, `≥ ${number(criteria.minExposureHours)} run h`];
  if (criteria.zeroRepeat) parts.push('any repeat: not effective');
  if (version !== undefined && version !== null) parts.push(`policy v${version}`);
  return <span data-testid="baseline-criteria">{parts.join(' · ')}</span>;
}

/** The verdict as sent with its rates per 1,000 run hours, reduction and MTBF bound; "Not verified yet" before one. */
export function VerdictText({ action }: { action: RcaActionView }) {
  const { decimal, percent, text } = useNumberFormat();
  const result = action.postAction?.effectiveness;
  if (!action.verdict) return <Absent>{NO_VERDICT}</Absent>;
  const reduction = result?.reduction === null || result?.reduction === undefined ? null : percent(Number(result.reduction) * 100);
  return (
    <span className="inline-flex flex-wrap items-center gap-2" data-testid="action-verdict">
      <ActionVerdictBadge verdict={action.verdict} />
      {result && (
        <span className="text-muted-foreground">
          {decimal(result.baselineRate, 2)} → {decimal(result.postRate, 2)} per {text('1,000')} run h{reduction ? ` (reduction ${reduction})` : ''}
          {result.mtbfLowerBound95Hours ? ` · MTBF at least ${decimal(result.mtbfLowerBound95Hours, 0)} h (${percent(95)})` : ''}
          {action.postAction?.exposure && <ExposureCoverage window={action.postAction.exposure} />}
        </span>
      )}
    </span>
  );
}

/**
 * The realized difference (D14, owner 14 Dec 2026): while the verdict is "Not enough evidence yet" it reads "Not verifiable
 * yet" with the coverage and the verdict's reasons on hover, never a figure.
 */
export function RealizedText({ action }: { action: RcaActionView }) {
  const { percent } = useNumberFormat();
  const realized = action.postAction?.realized;
  if (!realized) return <Absent>{NO_VERDICT}</Absent>;
  if (isRealizedVerifiable(action)) return <ActionRealized realized={realized} />;
  const coverage = coverageText(action.postAction?.effectiveness?.coverage, percent);
  const why = [coverage ? `State-data coverage: ${coverage}` : null, ...(action.postAction?.effectiveness?.reasons ?? [])].filter(Boolean).join(' ');
  return (
    <span title={why || undefined} className="cursor-help text-muted-foreground" data-testid="realized-not-verifiable">
      {NOT_VERIFIABLE}
      {why && <span className="sr-only">. {why}</span>}
    </span>
  );
}
