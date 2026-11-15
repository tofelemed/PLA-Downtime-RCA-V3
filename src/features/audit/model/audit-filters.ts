import type { AuditFilters } from '@/api/v2/queries/administration-audit';
import { ALL } from '@/features/admin/shared/filter-select';
import { exportFileName, plantFileDay } from '@/features/ux-kit/format/export-file-name';

/** Filters of the audit page as kept in the URL (strings; `from` / `to` are UTC instants; `signins` '1' or ''). */
export interface AuditUrlFilters {
  from: string;
  to: string;
  q: string;
  action: string;
  entity: string;
  signins: string;
}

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
 * sign-in action shows it whatever the switch. Nothing is counted here.
 */
export function toAuditFilters(values: AuditUrlFilters, periodActions: readonly string[]): AuditRequest {
  const actions = actionsOf(values, periodActions);
  return {
    filters: {
      from: values.from || undefined,
      to: values.to || undefined,
      q: values.q || undefined,
      actions,
      entityTypes: values.entity === ALL ? undefined : [values.entity],
    },
    any: actions === undefined || actions.length > 0,
  };
}

/** Whether the list leaves sign-ins and views out: the switch is off and no action is picked (Ask 63.2). */
export const changesOnly = (values: Pick<AuditUrlFilters, 'action' | 'signins'>): boolean => values.action === ALL && values.signins !== '1';

/**
 * What the band is set to, for its folded phone button: "15 Oct – 14 Nov · All actions · All records", with
 * "Changes only" while sign-ins and views are left out (UI review 63.3).
 */
export function bandSummary(period: string, actionWord: string, recordWord: string, onlyChanges = false): string {
  return [period, actionWord, recordWord, ...(onlyChanges ? ['Changes only'] : [])].join(' · ');
}

/**
 * `traverse-forge-audit-log-<from day>-to-<last day>.csv`: plant days in the name, ISO / UTC times inside. `to`
 * is the exclusive end, so the name shows the last day included (the day of `to` − 1 ms).
 */
export function auditExportFileName(filters: AuditFilters, timezone: string): string {
  const end = Date.parse(filters.to ?? '');
  const last = Number.isNaN(end) ? filters.to : new Date(end - 1).toISOString();
  return exportFileName(['audit-log', plantFileDay(filters.from, timezone), 'to', plantFileDay(last, timezone)]);
}
