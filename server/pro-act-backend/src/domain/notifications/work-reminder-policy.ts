import { integer, record, WorkflowPolicyError } from '../close/policy-fields';

/**
 * `work_reminders` body (decision 26, D-P6-5): the timings of the work and downtime reminders of one plant, a
 * versioned plant rule signed off by a second person. Every value is a positive whole number.
 */
export interface WorkReminderPolicy {
  /** an RCA action or task is "due soon" this many days before its due date */
  dueLeadDays: number;
  /** overdue this many days → the case team lead / task assigner is told too */
  overdueEscalateDays: number;
  /** an uncoded unplanned stop that ended this many hours ago is a backlog */
  uncodedAgeHours: number;
  /** ... and is escalated after this many hours */
  uncodedEscalateHours: number;
  /** an open unplanned stop running this many hours is a long stop (the long-stop threshold, P7 N17) */
  longStopHours: number;
  /** ... and is escalated after this many hours */
  longStopEscalateHours: number;
}

/** The deployment defaults the reminders used before decision 26 (environment keys until P6.6): 2 d, 7 d, 4 h, 24 h, 2 h, 8 h. */
export const WORK_REMINDER_DEFAULT: Readonly<WorkReminderPolicy> =
  Object.freeze({
    dueLeadDays: 2,
    overdueEscalateDays: 7,
    uncodedAgeHours: 4,
    uncodedEscalateHours: 24,
    longStopHours: 2,
    longStopEscalateHours: 8,
  });

/** An escalation that comes at or before its first level would never be a second step. */
function assertEscalatesLater(
  age: number,
  escalate: number,
  what: string,
): void {
  if (escalate <= age) {
    throw new WorkflowPolicyError(
      `${what}: the escalation (${escalate} h) must come after the first reminder (${age} h)`,
    );
  }
}

/** The stored or drafted body checked; a refused body throws `WorkflowPolicyError` (422 INVALID_POLICY at the API). */
export function parseWorkReminderPolicy(body: unknown): WorkReminderPolicy {
  const raw = record(body, 'work_reminders');
  const policy: WorkReminderPolicy = {
    dueLeadDays: integer(raw.dueLeadDays, 'dueLeadDays', 1),
    overdueEscalateDays: integer(
      raw.overdueEscalateDays,
      'overdueEscalateDays',
      1,
    ),
    uncodedAgeHours: integer(raw.uncodedAgeHours, 'uncodedAgeHours', 1),
    uncodedEscalateHours: integer(
      raw.uncodedEscalateHours,
      'uncodedEscalateHours',
      1,
    ),
    longStopHours: integer(raw.longStopHours, 'longStopHours', 1),
    longStopEscalateHours: integer(
      raw.longStopEscalateHours,
      'longStopEscalateHours',
      1,
    ),
  };
  assertEscalatesLater(
    policy.uncodedAgeHours,
    policy.uncodedEscalateHours,
    'Uncoded stops',
  );
  assertEscalatesLater(
    policy.longStopHours,
    policy.longStopEscalateHours,
    'Long stops',
  );
  return policy;
}
