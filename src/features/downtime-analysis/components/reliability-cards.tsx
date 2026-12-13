import type { ReliabilityRowView } from '@/api/v2/types/reports';
import { DurationText } from '@/features/ux-kit/duration-text';
import { KpiCard, KpiCardGrid } from '@/features/ux-kit/kpi-card';
import type { DigitSystem } from '@/lib/dates';
import { formatCount } from '../model/kpi-display';
import { reliabilityFigures, type ReliabilityFigure } from '../model/reliability-figures';

function valueOf(figure: ReliabilityFigure, digits: DigitSystem) {
  if (figure.value === null) return null;
  return figure.kind === 'duration' ? <DurationText seconds={figure.value} /> : formatCount(figure.value, digits);
}

export interface ReliabilityCardsProps {
  row: ReliabilityRowView;
  /** the server's failure definition, on the Failures card's hover */
  definition: string | undefined;
  digits: DigitSystem;
}

/**
 * One unit's reliability as KPI cards (owner P01 13 Dec 2026): label, icon and the server's value; the meaning — and for
 * a "—" the server's reason — on hover. Static cards: no list holds a unit's failures (the event list cannot filter by
 * failure severity or failure mode), and a unit's unplanned stops are not its failures (downtime-sme D5).
 */
export function ReliabilityCards({ row, definition, digits }: ReliabilityCardsProps) {
  return (
    <KpiCardGrid testId="reliability-cards">
      {reliabilityFigures(row, definition).map((figure) => (
        <div key={figure.id} className="grid min-w-0" data-testid={`kpi-${figure.id}`} data-value={figure.value ?? ''}>
          <KpiCard label={figure.label} value={valueOf(figure, digits)} icon={figure.icon} iconTone={figure.tone} caption={figure.caption} testId={`kpi-${figure.id}-card`} />
        </div>
      ))}
    </KpiCardGrid>
  );
}
