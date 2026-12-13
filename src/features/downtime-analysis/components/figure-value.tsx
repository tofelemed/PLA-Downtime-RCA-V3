import { DurationText } from '@/features/ux-kit/duration-text';
import { useCalendarPreference } from '@/lib/dates';
import { formatCount, formatRatio, type TileSpec } from '../model/kpi-display';

/** A period figure's server value in its kind's format ("7 d 16 h", "93.6 %", "2,223"): formatting only, never a sum. */
export function FigureValue({ spec, value }: { spec: TileSpec; value: string }) {
  const { digits } = useCalendarPreference();
  if (spec.kind === 'duration') return <DurationText seconds={value} />;
  if (spec.kind === 'ratio') return <>{formatRatio(value, 1, digits)}</>;
  return <>{formatCount(value, digits)}</>;
}
