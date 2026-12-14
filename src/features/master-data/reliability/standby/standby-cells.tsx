import type { StandbyEquipmentView, StandbyMetricsView } from '@/api/v2/types/reliability';
import { Button } from '@/features/ux-kit/controls/button';
import { DurationText } from '@/features/ux-kit/duration-text';
import { mtbfText, type MetricFormat } from './standby-metrics-model';

export interface RetireButtonProps {
  row: StandbyEquipmentView;
  assetLabel: (id: string) => string;
  /** null = the reader may not retire (no write capability) */
  onRetire: ((row: StandbyEquipmentView) => void) | null;
}

/** "Retire" (small, grey) on a duty still running, named after its asset (page 47 ruling 20); nothing on an ended one. */
export function RetireButton({ row, assetLabel, onRetire }: RetireButtonProps) {
  if (!onRetire || row.effectiveTo) return null;
  return (
    <Button size="sm" variant="secondary" aria-label={`Retire standby duty of ${assetLabel(row.assetId)}`} onClick={() => onRetire(row)}>
      Retire
    </Button>
  );
}

/** The server's MTBF as a duration, or its reason in words ("No failures in the window", ruling 22). */
export function MtbfCell({ metrics, format }: { metrics: StandbyMetricsView; format: MetricFormat }) {
  const value = metrics.operatingMtbf.value;
  return value === null ? <>{mtbfText(metrics, format)}</> : <DurationText seconds={value} />;
}
