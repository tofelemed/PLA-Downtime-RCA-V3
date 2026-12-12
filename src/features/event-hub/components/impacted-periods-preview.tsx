import { useMemo, type ReactNode } from 'react';
import { usePeriodSummaries } from '@/api/v2/queries/period-overview';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { FormPart } from '@/features/ux-kit/form-part';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { GRID_WORKFLOW_LABELS, GRID_WORKFLOW_TONES, labelOf } from '@/features/ux-kit/labels';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { formatTime, useCalendarPreference } from '@/lib/dates';
import { NoPlanLink } from '@/features/month-close/components/no-plan-notice';
import { usePlantFormat } from '../hooks/use-plant-format';
import { useEventHubEnv } from '../use-event-hub-env';
import { periodLabel } from '../model/period-label';
import { PeriodLink } from './period-link';

/** Owner decision 2026-10-19: a period without a plan and without accounting reads "No approved plan covers this period". */
const withoutPlan = (period: PeriodSummaryView) => period.planId === null && period.workflowState === 'none';

export interface ImpactedPeriodsPreviewProps {
  unitId: string;
  /** UTC interval the change touches; an open end uses the as-of instant of the event */
  from: string;
  to: string | null;
}

interface ImpactedPeriodsListProps extends ImpactedPeriodsPreviewProps {
  /** opt-in: a line under the list that depends on the listed periods (the form's Ask 2 note) */
  note?: (periods: readonly PeriodSummaryView[]) => ReactNode;
}

function PeriodRow({ period }: { period: PeriodSummaryView }) {
  const env = useEventHubEnv();
  const preference = useCalendarPreference();
  const { shortDay } = usePlantFormat();
  const time = (iso: string) => formatTime(iso, { timeZone: env.timezone, ...preference });
  const tone = toneOf(GRID_WORKFLOW_TONES, period.workflowState);
  return (
    <li className="flex flex-wrap items-center gap-2 text-sm" data-testid="impacted-period">
      <PeriodLink periodId={period.periodId} planId={period.planId} approved={period.workflowState === 'approved'}>
        {periodLabel(period.localDate, period.shiftName, shortDay)}
      </PeriodLink>
      <span className="text-muted-foreground tabular-nums">
        {time(period.utcStart)}–{time(period.utcEnd)}
      </span>
      {withoutPlan(period) ? (
        <NoPlanLink />
      ) : (
        <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="impacted-period-workflow" data-state={period.workflowState}>
          {labelOf(GRID_WORKFLOW_LABELS, period.workflowState)}
        </StatusBadge>
      )}
      {period.isExcluded && <StatusBadge tone="neutral">Excluded</StatusBadge>}
    </li>
  );
}

/**
 * The periods overlapping an event with their accounting workflow (UX04 "review impacted periods"; owner finding 2: the
 * server's `workflowState` in the shared wording, never the display-only readiness): "17 Oct · Shift A · 06:00–14:00",
 * 20 at a time, "Show more periods" for the rest. A period with a plan links to its workspace; Back there returns here.
 */
export function ImpactedPeriodsList({ unitId, from, to, note }: ImpactedPeriodsListProps) {
  const env = useEventHubEnv();
  // an open event runs to now; fixed once per interval so the query key stays stable
  const until = useMemo(() => to ?? new Date().toISOString(), [to]);
  const query = usePeriodSummaries({ unitIds: [unitId], from, to: until }, env.timezone);
  const periods = flattenPages(query.data?.pages);
  const state = dataStateOf(query, { isEmpty: periods.length === 0 });
  return (
    <div className="space-y-2">
      <DataState state={state} error={query.error} detail={state === 'empty' ? 'No production period overlaps this interval (no accounting is affected).' : undefined}>
        <ul className="space-y-1.5">
          {periods.map((period) => (
            <PeriodRow key={period.periodId} period={period} />
          ))}
        </ul>
      </DataState>
      {query.hasNextPage && (
        <Button type="button" size="sm" variant="outline" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          Show more periods
        </Button>
      )}
      {note?.(periods)}
    </div>
  );
}

/** Accounting a save can change (page 31 Ask 2): approved, in review or waiting to be recalculated. */
const SETTLED_STATES: readonly string[] = ['approved', 'in_review', 'stale'];

function SettledNote({ periods }: { periods: readonly PeriodSummaryView[] }) {
  if (!periods.some((period) => SETTLED_STATES.includes(period.workflowState))) return null;
  return (
    <WarningNote lead="Saving can change approved or in-review accounting:" testId="impacted-periods-note">
      an approved period keeps its figures and gets a change proposal if they change; a period in review goes back to review.
    </WarningNote>
  );
}

export interface ImpactedPeriodsPartProps {
  unitId: string;
  /** the typed interval; null until a start is typed */
  interval: { from: string; to: string | null } | null;
}

/**
 * The form's last part (page 31 rulings 23, 24): which shift accounting a save will recalculate, seen before saving, with
 * the Ask 2 note when approved or in-review accounting is listed; before a unit and a start, what to type.
 */
export function ImpactedPeriodsPart({ unitId, interval }: ImpactedPeriodsPartProps) {
  return (
    <FormPart title="Impacted periods" testId="impacted-periods">
      <div className="sm:col-span-2">
        {unitId && interval ? (
          <ImpactedPeriodsList unitId={unitId} from={interval.from} to={interval.to} note={(periods) => <SettledNote periods={periods} />} />
        ) : (
          <p className="text-sm text-muted-foreground">Choose the unit and the start to see the periods this event touches.</p>
        )}
      </div>
    </FormPart>
  );
}

/** The form's part: which shift accounting a save will recalculate, seen before saving. */
export function ImpactedPeriodsPreview(props: ImpactedPeriodsPreviewProps) {
  return (
    <section aria-label="Impacted periods" data-testid="impacted-periods" className="space-y-1">
      <h3 className="text-sm font-medium">Impacted periods</h3>
      <ImpactedPeriodsList {...props} />
    </section>
  );
}
