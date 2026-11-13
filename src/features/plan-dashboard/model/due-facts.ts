import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { formatShortDateTime, type DateDisplayOptions } from '@/lib/dates';
import { dueStageWord } from './sla-labels';

type Sla = NonNullable<PeriodSummaryView['sla']>;

/** What a period's Due cell says, each fact once (page 9 ruling 14, UI review 9.2). */
export interface DueFacts {
  sla: Sla;
  /** the stage word when the Workflow badge does not already say it ("Production day not ended", "To submit" on Not calculated) */
  word: string | null;
  /** the due time of the current stage on the plant clock ("2 Nov 14:30") */
  due: string | null;
  /** a badge on the second line: waiting for data, escalated, rejected n× */
  laterBadges: boolean;
}

const laterBadgesOf = (sla: Sla) => sla.onHold || sla.escalationLevel > 0 || sla.rejectionEscalated;

/**
 * The Due cell's facts, or null when it has none to show (no SLA, or an approved period with no badge): the cell then
 * reads a plain "—" (UI review 9.10) and a stacked phone row leaves the line out (X16).
 */
export function dueFactsOf(row: Pick<PeriodSummaryView, 'sla' | 'workflowState'>, dateOpts: DateDisplayOptions, withYear: boolean): DueFacts | null {
  const sla = row.sla;
  if (!sla) return null;
  const word = dueStageWord(sla, row.workflowState);
  const due = sla.dueAt && sla.stage !== 'waiting_for_data' ? formatShortDateTime(sla.dueAt, dateOpts, withYear) : null;
  const laterBadges = laterBadgesOf(sla);
  if (!word && !due && !sla.overdue && !laterBadges) return null;
  return { sla, word, due, laterBadges };
}
