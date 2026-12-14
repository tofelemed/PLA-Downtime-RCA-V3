import type { AuditFilters } from '@/api/v2/queries/administration-audit';
import { ALL } from '@/features/admin/shared/filter-select';
import { exportFileName, plantFileDay } from '@/features/ux-kit/format/export-file-name';

/** Filters of the audit list as kept in the URL (strings; `user` an actor id or 'all'; `signins` '1' or ''). */
export interface AuditUrlFilters {
  q: string;
  user: string;
  action: string;
  entity: string;
  signins: string;
}

/** The entry time window (half-open, UTC instants): the header window or a link's own dates. */
export interface AuditWindow {
  from: string;
  to: string;
}

export const AUDIT_FILTER_DEFAULTS: AuditUrlFilters = { q: '', user: ALL, action: ALL, entity: ALL, signins: '' };

/** Sign-ins, sign-outs and recorded views: behind the band's switch (page 63 Ask 63.2, owner D24). */
export const SIGN_IN_ACTIONS: readonly string[] = ['LOGIN', 'LOGOUT', 'READ'];

/** The request's filters plus whether there is anything to ask for (no change in the period → the empty text). */
export interface AuditRequest {
  filters: AuditFilters;
  /** false when the switch is off and the period has only sign-ins and views: nothing is requested */
  any: boolean;
}

/** The actions the list asks for: the one picked; with the switch off, the period's own action keys but the sign-ins. */
function actionsOf(values: AuditUrlFilters, periodActions: readonly string[]): readonly string[] | undefined {
  if (values.action !== ALL) return [values.action];
  if (values.signins === '1') return undefined;
  return periodActions.filter((action) => !SIGN_IN_ACTIONS.includes(action));
}

/**
 * The list's and the export's filters. The changes come first (Ask 63.2): while the switch is off and no action is
 * picked, the request names the period's actions from the server's summary, sign-ins and views left out; picking a
 * sign-in action shows it whatever the switch. A picked user asks for that actor's entries. Nothing is counted here.
 */
export function toAuditFilters(values: AuditUrlFilters, periodActions: readonly string[], window: AuditWindow): AuditRequest {
  const actions = actionsOf(values, periodActions);
  return {
    filters: {
      from: window.from,
      to: window.to,
      q: values.q || undefined,
      actions,
      entityTypes: values.entity === ALL ? undefined : [values.entity],
      userIds: values.user === ALL || !values.user ? undefined : [values.user],
    },
    any: actions === undefined || actions.length > 0,
  };
}

/** Whether the list leaves sign-ins and views out: the switch is off and no action is picked (Ask 63.2). */
export const changesOnly = (values: Pick<AuditUrlFilters, 'action' | 'signins'>): boolean => values.action === ALL && values.signins !== '1';

/**
 * `traverse-forge-audit-log-<from day>-to-<last day>.csv`: plant days in the name, ISO / UTC times inside. `to`
 * is the exclusive end, so the name shows the last day included (the day of `to` − 1 ms).
 */
export function auditExportFileName(filters: AuditFilters, timezone: string): string {
  const end = Date.parse(filters.to ?? '');
  const last = Number.isNaN(end) ? filters.to : new Date(end - 1).toISOString();
  return exportFileName(['audit-log', plantFileDay(filters.from, timezone), 'to', plantFileDay(last, timezone)]);
}
