import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import type { StatusTone } from '@/features/ux-kit/status-tone';
import { flagLabel } from './display';

/**
 * The OT feed's review flags of a declared period (owner P02): the identity mismatch has its own Close checks row, the
 * feed's status flags another; the other review flags stay with the statement.
 */
export const OT_IDENTITY_FLAG = 'declared_identity_mismatch';
export const OT_STATUS_FLAGS: ReadonlySet<string> = new Set(['declared_loss_missing', 'declared_actual_missing', 'declared_actual_estimated', 'duplicate_declared_loss', 'declared_grain_mismatch']);

/** Flags the statement card leaves out: said by a Close checks row, or a fact of the basis label (declared: no capacity). */
export const CLOSE_CHECK_FLAGS: ReadonlySet<string> = new Set([OT_IDENTITY_FLAG, ...OT_STATUS_FLAGS, 'capacity_not_applicable']);

const flagsOf = (view: Pick<ReconciliationView, 'slices'>) => new Set(view.slices.flatMap((slice) => slice.flags));

/** One check: its tone (success passes, danger blocks, warning needs a look, neutral informs), its words and its value. */
export interface CloseCheck {
  key: string;
  tone: StatusTone;
  label: string;
  value?: string;
}

/** "Calculated": the server's run of the shown revision (the page reads nothing else to say so). */
export function calculatedCheck(view: Pick<ReconciliationView, 'baseRunId'>): CloseCheck {
  return view.baseRunId ? { key: 'calculated', tone: 'success', label: 'Calculated' } : { key: 'calculated', tone: 'danger', label: 'Not calculated', value: 'recompute first' };
}

/** "Submission current": a revision in review whose inputs changed after submission cannot be decided (stale). */
export function currentCheck(view: Pick<ReconciliationView, 'revision'>): CloseCheck | null {
  if (view.revision.lifecycle !== 'in_review') return null;
  return view.revision.isStale ? { key: 'current', tone: 'warning', label: 'Submission current', value: 'inputs changed' } : { key: 'current', tone: 'success', label: 'Submission current' };
}

/** The OT identity row of a declared period: planned − actual against OT's declared shortfall (the server's flag). */
export function otIdentityCheck(view: Pick<ReconciliationView, 'slices'>, declared: boolean): CloseCheck | null {
  if (!declared || view.slices.length === 0) return null;
  const label = 'OT identity: planned − actual vs declared shortfall';
  return flagsOf(view).has(OT_IDENTITY_FLAG) ? { key: 'ot-identity', tone: 'warning', label, value: 'review' } : { key: 'ot-identity', tone: 'success', label };
}

/** The OT feed's status findings (missing, estimated, duplicate, other cadence), one line each; null when there is none. */
export function otStatusLines(view: Pick<ReconciliationView, 'slices'>): string[] {
  return [...flagsOf(view)].filter((flag) => OT_STATUS_FLAGS.has(flag)).map(flagLabel);
}
