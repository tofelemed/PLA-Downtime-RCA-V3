import { useLocation } from 'react-router-dom';
import { useCalendarPreference } from '@/lib/dates';
import { UiIcon } from '@/lib/icons';
import { usePeriodNeighbours, type PeriodNeighbour } from '../hooks/use-period-neighbours';
import { gridSearchOf } from '../model/period-exits';
import type { ListWindow, PeriodSpan } from '../model/period-neighbours';
import { periodPath, type PeriodSection } from '../model/period-navigation';
import { neighbourName, noNeighbourText, type NeighbourDirection } from '../model/period-options';
import { periodRowLabel } from '../model/period-row-label';
import { BandStepper } from './band-stepper';

export interface PeriodNeighbourNavProps {
  /** null at `/periods/:periodId` (a period without a plan): the steps open `/periods/<neighbour>` */
  planId: string | null;
  period: PeriodSpan & { periodId: string };
  /** the plan's window, or no bound while the period lies outside it (owner 10.10) */
  plan: ListWindow;
  section: PeriodSection;
  /** `?view=…&ledger=…` kept on the neighbour */
  search: string;
}

/** Test ids kept from the earlier links: ‹ is the next (newer) period, › the previous (older) one. */
const TEST_IDS: Readonly<Record<NeighbourDirection, string>> = { newer: 'period-next', older: 'period-previous' };

interface StepProps {
  direction: NeighbourDirection;
  neighbour: PeriodNeighbour | null;
  href: string | null;
  /** the grid's filters the page was opened with: a step keeps them for "Period accounting" (the event origin stays behind) */
  gridSearch: string;
  /** the steps are bound to the plan (its reason names it) */
  inPlan: boolean;
}

function Step({ direction, neighbour, href, gridSearch, inPlan }: StepProps) {
  const pref = useCalendarPreference();
  const Icon = direction === 'newer' ? UiIcon.previous : UiIcon.next;
  const label = neighbour ? periodRowLabel(neighbour, neighbour.isDayGrain ?? false, pref) : null;
  const attrs = { 'data-testid': TEST_IDS[direction], ...(neighbour ? { 'data-period-id': neighbour.periodId } : {}) };
  return (
    <BandStepper label={neighbourName(direction, label)} reason={href ? null : noNeighbourText(direction, inPlan)} action={{ to: href ?? '', state: gridSearch ? { gridSearch } : undefined }} attrs={attrs}>
      <Icon aria-hidden="true" className="h-4 w-4" />
    </BandStepper>
  );
}

/**
 * ‹ the newer and › the older period of the unit in the plan (page 10 ruling 3), from the server's exact neighbour
 * queries; same section and selection. Without one the step stays focusable and says why.
 */
export function PeriodNeighbourNav({ planId, period, plan, section, search }: PeriodNeighbourNavProps) {
  const { previous, next } = usePeriodNeighbours(period, plan);
  const gridSearch = gridSearchOf(useLocation().state);
  const hrefOf = (neighbour: PeriodNeighbour | null) => (neighbour ? `${periodPath(planId, neighbour.periodId, section)}${search}` : null);
  return (
    <div className="flex items-center gap-2" data-testid="period-neighbours">
      <Step direction="newer" neighbour={next} href={hrefOf(next)} gridSearch={gridSearch} inPlan={plan.from !== null} />
      <Step direction="older" neighbour={previous} href={hrefOf(previous)} gridSearch={gridSearch} inPlan={plan.from !== null} />
    </div>
  );
}
