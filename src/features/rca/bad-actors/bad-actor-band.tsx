import type { BadActorGroupBy } from '@/api/v2/types/bad-actors';
import { Label } from '@/components/ui/label';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PlantMonthInput } from '@/features/ux-kit/date-inputs/plant-month-input';
import { useCalendarPreference } from '@/lib/dates';
import { ReliabilityBand } from '../reliability/reliability-band';
import { bandSummary, GROUP_LABELS, LIMITS, limitLabel, monthText, type BadActorFilters } from './bad-actor-model';

const GROUPS = Object.keys(GROUP_LABELS) as BadActorGroupBy[];
const LIMIT_OPTIONS = LIMITS.map(String);

export interface BadActorBandProps {
  filters: BadActorFilters;
  /** the current plant month, the latest one offered */
  latestMonth: string;
  /** the RCA policy's rolling window the report covers ("3 Oct – 31 Dec 2026"); undefined while the report loads */
  windowText?: string;
  onChange: (patch: Partial<BadActorFilters>) => void;
}

/**
 * The band of Bad actors (ruling 21.1; screenshot check F1): one line — the review month (the plant calendar's 24
 * months) with the rolling window it ends ("Window 3 Oct – 31 Dec 2026"), "By asset" · "By asset and failure mode" and
 * "Top 5 / 10 / 20" — at fixed widths, labels for screen readers only; below 640 px one button reading
 * "December 2026 · window 3 Oct – 31 Dec 2026 · By asset · Top 5".
 */
export function BadActorBand({ filters, latestMonth, windowText, onChange }: BadActorBandProps) {
  const preference = useCalendarPreference();
  const month = monthText(filters.month, preference);
  return (
    <ReliabilityBand summary={bandSummary(filters, windowText ? `${month} · window ${windowText}` : month)}>
      <div className="w-full sm:w-44">
        <Label htmlFor="bad-actor-month" className="sr-only">
          Review month
        </Label>
        <PlantMonthInput id="bad-actor-month" value={filters.month} latest={latestMonth} onChange={(next) => onChange({ month: next })} />
      </div>
      {windowText && (
        <span className="inline-flex h-9 items-center whitespace-nowrap text-sm text-muted-foreground" data-testid="bad-actor-review-window">
          Window {windowText}
        </span>
      )}
      <BandSelect id="bad-actor-group" label="Group by" value={filters.groupBy} options={GROUPS} labelOf={(group) => GROUP_LABELS[group]} onChange={(groupBy) => onChange({ groupBy })} widthClass="sm:w-56" />
      <BandSelect id="bad-actor-limit" label="Top" value={String(filters.limit)} options={LIMIT_OPTIONS} labelOf={(limit) => limitLabel(Number(limit))} onChange={(limit) => onChange({ limit: Number(limit) })} widthClass="sm:w-28" />
    </ReliabilityBand>
  );
}
