import { eventBackTarget } from '@/features/event-hub/hooks/use-back-target';
import { REGISTER_PATH } from '@/features/period-register/model/register-links';

/** One link at the band's far end; the main one is outlined (owner band rule). */
export interface PeriodExit {
  to: string;
  label: string;
  main: boolean;
}

export interface PeriodExitFacts {
  /** the navigation state the period was opened with (`listSearch` from an event, `gridSearch` from the grid) */
  state: unknown;
  canViewAnalysis: boolean;
  /** the period's plan (null at `/periods/:periodId`); "Period accounting" is the register either way (owner P02 D1) */
  planId: string | null;
}

const field = (state: unknown, key: string): unknown => (typeof state === 'object' && state !== null ? (state as Record<string, unknown>)[key] : undefined);

/** The register's query the period was opened with (page 9 ruling 19, owner P02 D1), "" when none. */
export function gridSearchOf(state: unknown): string {
  const search = field(state, 'gridSearch');
  return typeof search === 'string' && search.startsWith('?') ? search : '';
}

/** Back to the event the period was opened from (its "Periods" tab sends `listSearch`), else null. */
export function eventOrigin(state: unknown): string | null {
  const target = eventBackTarget(field(state, 'listSearch'));
  return target.label === 'Event' ? target.to : null;
}

/**
 * The exits the header held (page 10 ruling 6): opened from an event, "Back to the event" then "Period accounting" (the
 * Period register with the filters it was opened with, owner P02 D1); otherwise "Period accounting"; an operator, who
 * reaches no register, "Events". The first exit is the main one.
 */
export function periodExits({ state, canViewAnalysis }: PeriodExitFacts): PeriodExit[] {
  const event = eventOrigin(state);
  const links: Array<Omit<PeriodExit, 'main'>> = [];
  if (event) links.push({ to: event, label: 'Back to the event' });
  if (canViewAnalysis) links.push({ to: `${REGISTER_PATH}${gridSearchOf(state)}`, label: 'Period accounting' });
  else if (!event) links.push({ to: '/events', label: 'Events' });
  return links.map((link, index) => ({ ...link, main: index === 0 }));
}

/**
 * The period page's parent link (owner P02): the period register, with the list's query the period was opened with; an
 * operator, who reaches no register, the events.
 */
export function periodParentOf(state: unknown, canViewAnalysis: boolean): { to: string; label: string } {
  return canViewAnalysis ? { to: `/period-accounting${gridSearchOf(state)}`, label: 'Period accounting' } : { to: '/events', label: 'Events' };
}
