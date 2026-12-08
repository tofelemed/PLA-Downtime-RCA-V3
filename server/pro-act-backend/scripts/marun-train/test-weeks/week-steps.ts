import {
  accountFaultDays,
  codeDeclaredLosses,
  recordBagStops,
  verifyStops,
} from './week-coding';
import { recordInvestigations, recordLots } from './week-records';
import {
  certifyDays,
  recomputeWindow,
  submitAndApprove,
} from './week-workflow';
import { Week } from './week-context';

/**
 * The test-week steps after the intake, in order. The lots come before the recalculation (P4 follow-up 3): approving
 * the 6 Nov transition lot after the period's approval gave a new actuals run (reject 8 t) that no calculation run
 * used, so the approved figures kept quality 1 and the 8 t in performance.
 */
export const WEEK_STEPS: ReadonlyArray<
  [string, (week: Week) => Promise<void>]
> = [
  ['bagging stops', recordBagStops],
  ['weigher-fault days per day', accountFaultDays],
  ['declared-loss coding', codeDeclaredLosses],
  ['stop verification', verifyStops],
  ['lots', recordLots],
  ['recalculation', recomputeWindow],
  ['submit and approve', submitAndApprove],
  ['day certification', certifyDays],
  ['investigations', recordInvestigations],
];
