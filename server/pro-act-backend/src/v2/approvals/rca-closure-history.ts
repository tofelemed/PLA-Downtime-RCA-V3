/**
 * The closure steps of an investigation as its history records them (`audit_log`, the verbs `transitionVerb` of
 * `rca-case-workflow.service.ts` writes through `caseAudit`). Returning a closure or reopening the investigation clears
 * the case's request and approval columns, so the approval page reads who asked, who decided, when and why from here
 * (UI review 42.5).
 */
export const CLOSURE_REQUESTED = 'rca_case.closure_requested';
export const CLOSURE_APPROVED = 'rca_case.closed';
export const CLOSURE_RETURNED = 'rca_case.closure_rejected';
export const CASE_REOPENED = 'rca_case.reopened';

type HistoryColumn = 'action' | 'actor_id' | 'at' | 'reason';

/**
 * SQL of one column of the investigation's latest history row among `actions`, on the inbox alias `r` (an `RCA`),
 * found through `IDX_audit_log_tenant_entity_at`. Callers read it for one record, or behind a `COALESCE` that reaches
 * it only when the case's own column is empty (never on a pending closure).
 */
export function latestClosureStep(
  column: HistoryColumn,
  actions: readonly string[],
): string {
  const verbs = actions.map((action) => `'${action}'`).join(', ');
  return `(SELECT al.${column} FROM audit_log al WHERE al.tenant_id = r.tenantId AND al.entity_type = 'rca_case' AND al.entity_id = r.id AND al.action IN (${verbs}) ORDER BY al.at DESC, al.id DESC LIMIT 1)`;
}
