/** `detail.dismissedBy` of a recommendation the trigger re-evaluation withdrew (no person resolved it). */
export const WITHDRAWN_BY = 'trigger-reevaluation';
export const WITHDRAW_REASON =
  'withdrawn: the event changed and no longer meets the RCA policy';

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

/** The detail of a withdrawn recommendation: a system dismissal with its reason. */
export function withdrawnDetail(
  detail: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...detail,
    dismissReason: WITHDRAW_REASON,
    dismissedBy: WITHDRAWN_BY,
  };
}

/** True for a recommendation the re-evaluation withdrew (a person's dismissal is final). */
export function isWithdrawn(row: {
  state?: string;
  detail?: Record<string, unknown> | null;
}): boolean {
  return row.state === 'dismissed' && row.detail?.dismissedBy === WITHDRAWN_BY;
}
