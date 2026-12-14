import type { RcaOutcomeView } from '@/api/v2/types/rca';
import { DurationText } from '@/features/ux-kit/duration-text';
import { NumberText } from '@/features/ux-kit/number-text';
import { EXPECTED_FROM_CORRECTION } from '../model/baseline-in-force';
import { RECURRENCE_DIGITS, RealizedFigure } from './realized-figure';
import { VerdictBadge } from './verdict-badge';

type RealizedRow = RcaOutcomeView['realized'][number];

/** An expected or observed figure as sent: downtime as a duration (never seconds), a count with two decimals. */
function MetricValue({ metric, value }: { metric: string; value: string }) {
  return metric === 'downtime_seconds' ? <DurationText seconds={value} /> : <NumberText value={value} fractionDigits={RECURRENCE_DIGITS} />;
}

/** Owner P03 D14: the verdict that the window cannot judge yet — no figure is shown until it reads Effective or Not effective. */
export const NOT_VERIFIABLE = 'Not verifiable yet';

/** The realised difference while the verdict is "Not enough evidence yet": the words, the coverage reason on hover. */
function NotVerifiable({ row, reason }: { row: RealizedRow; reason: string | undefined }) {
  return (
    <li className="space-y-1">
      <p>
        {row.title}:{' '}
        <span tabIndex={0} title={reason} className="text-muted-foreground" data-testid="realized-not-verifiable">
          {NOT_VERIFIABLE}
        </span>
      </p>
      <VerdictBadge verdict="insufficient_evidence" />
    </li>
  );
}

function RealizedItem({ row }: { row: RealizedRow }) {
  return (
    <li className="space-y-1">
      <p>
        {row.title}: <RealizedFigure metric={row.metric} difference={row.difference} />{' '}
        <span className="text-muted-foreground">
          (expected <MetricValue metric={row.metric} value={row.expected} />, observed <MetricValue metric={row.metric} value={row.observed} />)
        </span>
      </p>
      {row.baselineUsed?.source === 'corrected' && (
        <p className="text-xs text-muted-foreground" data-testid="realized-baseline">
          {EXPECTED_FROM_CORRECTION}
        </p>
      )}
      {row.verdict && <VerdictBadge verdict={row.verdict} />}
    </li>
  );
}

/**
 * The Outcome's realised differences, one per verified action (page 19 ruling 41, controller ruling F3b): "<action>: 0.01
 * fewer recurrences than expected (expected 0.01, observed 0.00)" — the word carries the sign, through the shared
 * `RealizedFigure` — then the verdict badge. The server's figures are shown as sent; nothing is computed here.
 */
export function OutcomeRealized({ data, reasonOf }: { data: RcaOutcomeView; reasonOf?: (actionId: string) => string | undefined }) {
  if (data.realized.length === 0) return <p className="text-sm text-muted-foreground">No verified action yet.</p>;
  return (
    <ul className="space-y-2 text-sm">
      {data.realized.map((row) =>
        row.verdict === 'insufficient_evidence' ? <NotVerifiable key={row.actionId} row={row} reason={reasonOf?.(row.actionId)} /> : <RealizedItem key={row.actionId} row={row} />,
      )}
    </ul>
  );
}
