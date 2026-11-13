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
  onChange: (patch: Partial<BadActorFilters>) => void;
}

/**
 * The band of Bad actors (ruling 21.1): line 1 the review month (the plant calendar's 24 months), line 2 "By asset" ·
 * "By asset and failure mode" and "Top 5 / 10 / 20" at fixed widths; labels for screen readers only; below 640 px one
 * button reading "November 2026 · By asset · Top 5".
 */
export function BadActorBand({ filters, latestMonth, onChange }: BadActorBandProps) {
  const preference = useCalendarPreference();
  const second = {
    label: 'Filters',
    summary: `${GROUP_LABELS[filters.groupBy]} · ${limitLabel(filters.limit)}`,
    content: (
      <>
        <BandSelect id="bad-actor-group" label="Group by" value={filters.groupBy} options={GROUPS} labelOf={(group) => GROUP_LABELS[group]} onChange={(groupBy) => onChange({ groupBy })} widthClass="sm:w-56" />
        <BandSelect id="bad-actor-limit" label="Top" value={String(filters.limit)} options={LIMIT_OPTIONS} labelOf={(limit) => limitLabel(Number(limit))} onChange={(limit) => onChange({ limit: Number(limit) })} widthClass="sm:w-28" />
      </>
    ),
  };
  return (
    <ReliabilityBand summary={bandSummary(filters, monthText(filters.month, preference))} second={second}>
      <div className="w-full sm:w-44">
        <Label htmlFor="bad-actor-month" className="sr-only">
          Review month
        </Label>
        <PlantMonthInput id="bad-actor-month" value={filters.month} latest={latestMonth} onChange={(month) => onChange({ month })} />
      </div>
    </ReliabilityBand>
  );
}
