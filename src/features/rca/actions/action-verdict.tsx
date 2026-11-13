import type { RcaActionView } from '@/api/v2/types/rca';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { labelOf, RCA_VERDICT_TONES } from '@/features/ux-kit/labels';
import { RCA_VERDICT_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { ExposureCoverage } from './exposure-coverage';
import { VerdictCoverage } from './verdict-coverage';

/**
 * The CA2 verdict of a verified action as a status badge with its glyph (page 19 ruling 10: Effective success, Not
 * effective danger, Not enough evidence yet warning), its rates per 1,000 run hours, coverage and reasons as sent.
 */
export function ActionVerdict({ action }: { action: RcaActionView }) {
  const result = action.postAction?.effectiveness;
  const { decimal, percent, text } = useNumberFormat();
  if (!action.verdict) return null;
  const share = result?.reduction ?? null;
  const reduction = share === null ? null : percent(Number(share) * 100);
  const tone = toneOf(RCA_VERDICT_TONES, action.verdict);
  return (
    <div className="space-y-1 text-sm" data-testid="action-verdict">
      <p className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="verdict-badge">
          {labelOf(RCA_VERDICT_LABELS, action.verdict)}
        </StatusBadge>
        {result && (
          <span className="text-muted-foreground">
            same-mode rate {decimal(result.baselineRate, 2)} → {decimal(result.postRate, 2)} per {text('1,000')} run hours
            {reduction ? ` (reduction ${reduction})` : ''}
            {result.mtbfLowerBound95Hours ? ` · MTBF at least ${decimal(result.mtbfLowerBound95Hours, 0)} h (${percent(95)})` : ''}
            {action.postAction?.exposure && <ExposureCoverage window={action.postAction.exposure} />}
          </span>
        )}
      </p>
      <VerdictCoverage coverage={result?.coverage} />
      {result && result.reasons.length > 0 && (
        <ul className="list-disc pl-5 text-muted-foreground">
          {result.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
