import type { RcaOutcomeView } from '@/api/v2/types/rca';
import { DurationText } from '@/features/ux-kit/duration-text';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_VERDICT_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { RCA_VERDICT_TONES } from '@/features/ux-kit/labels/status-tones';
import { NumberText } from '@/features/ux-kit/number-text';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { EXPECTED_FROM_CORRECTION } from '../model/baseline-in-force';
import { RealizedFigure } from './realized-figure';

type RealizedRow = RcaOutcomeView['realized'][number];

/** An expected or observed figure as sent: downtime as a duration (never seconds), a count with two decimals. */
function MetricValue({ metric, value }: { metric: string; value: string }) {
  return metric === 'downtime_seconds' ? <DurationText seconds={value} /> : <NumberText value={value} fractionDigits={QUANTITY_DIGITS} />;
}

/** The action's effectiveness verdict: tone and glyph from the one verdict map (page 19 ruling 10). */
function VerdictBadge({ verdict }: { verdict: string }) {
  const tone = toneOf(RCA_VERDICT_TONES, verdict);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {labelOf(RCA_VERDICT_LABELS, verdict)}
    </StatusBadge>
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
export function OutcomeRealized({ data }: { data: RcaOutcomeView }) {
  if (data.realized.length === 0) return <p className="text-sm text-muted-foreground">No verified action yet.</p>;
  return (
    <ul className="space-y-2 text-sm">
      {data.realized.map((row) => (
        <RealizedItem key={row.actionId} row={row} />
      ))}
    </ul>
  );
}
