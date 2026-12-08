/** `detail.dismissedBy` and reason of a recommendation the system withdrew (no person resolved it). */
export const WITHDRAWALS = {
  reevaluation: {
    by: 'trigger-reevaluation',
    reason: 'withdrawn: the event changed and no longer meets the RCA policy',
  },
  retraction: {
    by: 'event-retraction',
    reason: 'withdrawn: the event was retracted',
  },
} as const;
export type WithdrawalKind = keyof typeof WITHDRAWALS;
export const WITHDRAWN_BY = WITHDRAWALS.reevaluation.by;
const WITHDRAWN_MARKS: ReadonlySet<unknown> = new Set(
  Object.values(WITHDRAWALS).map((mark) => mark.by),
);

/** The stored fields of an evaluation that decide whether a re-evaluation may withdraw it. */
export interface WithdrawableEvaluation {
  id: string;
  idempotencyKey: string;
  provisional: boolean;
  outcome: string;
  state: string;
  firedOn: string;
}

/**
 * Open provisional recommendations of an event (fired on elapsed time while it was open) whose key the
 * latest evaluation no longer produces: the event changed (closed short, re-timed, re-classed) and the
 * firing does not meet the policy any more. Confirmed firings, cases, links and resolved rows stay.
 */
export function staleProvisional(
  stored: readonly WithdrawableEvaluation[],
  candidates: ReadonlyArray<{ idempotencyKey: string }>,
): string[] {
  const live = new Set(candidates.map((c) => c.idempotencyKey));
  return stored
    .filter(
      (row) =>
        row.provisional &&
        row.state === 'open' &&
        row.outcome === 'recommended' &&
        row.firedOn === 'threshold_crossed_open' &&
        !live.has(row.idempotencyKey),
    )
    .map((row) => row.id);
}

/**
 * Open recommendations of a retracted event: the system fired them and no person handled them yet, so
 * they are withdrawn whether provisional or confirmed. Cases, links and resolved rows stay.
 */
export function retractedOpen(
  stored: readonly WithdrawableEvaluation[],
): string[] {
  return stored
    .filter((row) => row.state === 'open' && row.outcome === 'recommended')
    .map((row) => row.id);
}

/** The detail of a withdrawn recommendation: a system dismissal with its reason. */
export function withdrawnDetail(
  detail: Record<string, unknown>,
  kind: WithdrawalKind = 'reevaluation',
): Record<string, unknown> {
  const mark = WITHDRAWALS[kind];
  return { ...detail, dismissReason: mark.reason, dismissedBy: mark.by };
}

/** True for a recommendation the system withdrew (a person's dismissal is final). */
export function isWithdrawn(row: {
  state?: string;
  detail?: Record<string, unknown> | null;
}): boolean {
  return (
    row.state === 'dismissed' && WITHDRAWN_MARKS.has(row.detail?.dismissedBy)
  );
}

/** True for a re-evaluation withdrawal only: it is reopened if the firing holds again (a retraction is final). */
export function isReopenable(row: {
  state?: string;
  detail?: Record<string, unknown> | null;
}): boolean {
  return (
    row.state === 'dismissed' &&
    row.detail?.dismissedBy === WITHDRAWALS.reevaluation.by
  );
}
