import { lazy, Suspense, useState } from 'react';
import type { useCapacityGapReport } from '@/api/v2/queries/capacity-gap';
import type { CapacityGapRowView } from '@/api/v2/types/capacity-gap';
import { Skeleton } from '@/components/ui/skeleton';
import { formatRatio } from '@/features/downtime-analysis/model/kpi-display';
import { CHART_PLOT_CLASS } from '@/features/ux-kit/chart-frame';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { AnalyticsCard } from '../components/analytics-card';
import { BandSelect } from '../components/band-select';
import type { CardNoticeEntry } from '../model/card-notice';
import { CAPACITY_GAP_HELP } from './capacity-gap-help';
import { RateLadderKpis } from './rate-ladder-kpis';
import { drawnKinds, ladderOf, notDrawnText, profileOptionLabel } from './rate-ladder-model';

const RateLadderChart = lazy(() => import('./rate-ladder-chart').then((module) => ({ default: module.RateLadderChart })));

export const NO_PROFILE_TEXT = 'No approved production profile is in force for these units and products at this date.';

export interface RateLadderCardProps {
  query: ReturnType<typeof useCapacityGapReport>;
  /** the scope can hold several units: the picker names each profile's unit */
  showUnit: boolean;
  profileTo?: (row: CapacityGapRowView) => string;
}

/** The chosen profile's ladder: its four rates as KPI cards, then the chart on its own row. */
function LadderBody({ row, profileTo }: { row: CapacityGapRowView; profileTo?: string }) {
  const { decimal, digits } = useNumberFormat();
  const ladder = ladderOf(row, { decimal: (value) => decimal(value, 1), percent: (ratio) => formatRatio(ratio, 1, digits) });
  return (
    <>
      <RateLadderKpis row={row} profileTo={profileTo} />
      {ladder.points.length > 0 && (
        <Suspense fallback={<Skeleton className={CHART_PLOT_CLASS} />}>
          <RateLadderChart ladder={ladder} />
        </Suspense>
      )}
    </>
  );
}

interface ProfilePickerProps {
  rows: readonly CapacityGapRowView[];
  value: string;
  showUnit: boolean;
  onChange: (profileId: string) => void;
}

/** Which profile the ladder draws, named by its product (and unit while the scope holds several). */
function ProfilePicker({ rows, value, showUnit, onChange }: ProfilePickerProps) {
  const labels = new Map(rows.map((entry) => [entry.profileId, profileOptionLabel(entry, showUnit)]));
  return <BandSelect<string> id="capacity-profile" label="Profile" value={value} options={[...labels.keys()]} labelOf={(id) => labels.get(id) ?? id} onChange={onChange} />;
}

/** One profile names the card; several leave the name to the picker. */
const ladderTitle = (rows: readonly CapacityGapRowView[]) => (rows.length === 1 ? `Rate ladder · ${profileOptionLabel(rows[0], false)}` : 'Rate ladder');

/** The profile the ladder draws: the one picked, else the first row. */
function useChosenProfile(rows: readonly CapacityGapRowView[]) {
  const [picked, setPicked] = useState<string | null>(null);
  return { row: rows.find((entry) => entry.profileId === picked) ?? rows[0] ?? null, choose: setPicked };
}

/** The card's one "!": a set rate in another unit stays off the axis. */
function ladderNotices(row: CapacityGapRowView | null): CardNoticeEntry[] {
  const text = row ? notDrawnText(drawnKinds(row).notDrawn) : null;
  return [text !== null && { text, testId: 'capacity-not-drawn' }];
}

/**
 * The rate ladder of one approved profile (owner 13 Dec 2026): the profile picker top right when the scope holds several,
 * the "?" with the formula and the rule, one "!" when a rate is in another unit and stays off the axis.
 */
export function RateLadderCard({ query, showUnit, profileTo }: RateLadderCardProps) {
  const rows = query.data?.items ?? [];
  const { row, choose } = useChosenProfile(rows);
  return (
    <AnalyticsCard
      title={ladderTitle(rows)}
      testId="capacity-ladder-card"
      query={query}
      response={undefined}
      isEmpty={rows.length === 0 && query.data !== undefined}
      emptyText={NO_PROFILE_TEXT}
      splitHead
      help={CAPACITY_GAP_HELP}
      notices={ladderNotices(row)}
      actions={row && rows.length > 1 ? <ProfilePicker rows={rows} value={row.profileId} showUnit={showUnit} onChange={choose} /> : undefined}
    >
      {row && <LadderBody row={row} profileTo={profileTo?.(row)} />}
    </AnalyticsCard>
  );
}
