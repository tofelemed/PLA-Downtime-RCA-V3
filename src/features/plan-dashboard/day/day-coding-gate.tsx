import type { CodingGateView } from '@/api/v2/types/stop-coding';
import { plural } from '@/features/ux-kit/format/plural';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { gateVerdictTone, gateVerdictWord } from '../model/coding-gate-text';
import { formatRatioPercent } from '../model/display';

/**
 * SME D12 daily target on the production day: the server's verdict over the day's stops (a reason or "investigation
 * pending" each, coded stop time against the daily target, pilot 99 %). One line named by its purpose, the verdict a
 * badge (UI review 10.6): "Day coding · Complete · 1 loss event, 0 uncoded · coded share of the shortfall 100 % (daily
 * target 99 %, to certify the day)" — the shift's coding card says "to submit", so the two targets read as two rules
 * (downtime-sme D12). Nothing is computed here; a day without stops shows nothing.
 */
export function DayCodingGate({ gate, declared = false }: { gate: CodingGateView | null; declared?: boolean }) {
  const { number, digits } = useNumberFormat();
  if (!gate || gate.stops === 0) return null;
  const tone = gateVerdictTone(gate);
  const counted = declared ? plural(gate.stops, 'loss event', 'loss events', number) : plural(gate.stops, 'stop', 'stops', number);
  return (
    <p className="text-sm" data-testid="day-coding-gate" data-passes={gate.passes} data-mode={gate.mode}>
      Day coding ·{' '}
      <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="day-coding-verdict">
        {gateVerdictWord(gate, 'certification')}
      </StatusBadge>{' '}
      · {counted}, {number(gate.uncoded)} uncoded · {declared ? 'coded share of the shortfall' : 'coded stop time'} {formatRatioPercent(gate.codedRatio, digits)} (daily target{' '}
      {formatRatioPercent(gate.target, digits)}, to certify the day)
    </p>
  );
}
