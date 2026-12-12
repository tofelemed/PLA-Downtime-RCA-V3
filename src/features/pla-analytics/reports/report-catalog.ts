import { OPS_VIEWS } from '@/features/ops-reports/ops-report-registry';

/** A report as the page shows it: its `?view=` key and its label. */
export interface ReportEntry {
  key: string;
  label: string;
}

/** A report type of the top bar and its reports, in menu order. */
export interface ReportType {
  key: string;
  label: string;
  views: readonly string[];
}

const LABELS: Readonly<Record<string, string>> = {
  production: 'OEE and downtime',
  reconciliation: 'Reconciliation',
  value: 'Loss value',
  exports: 'Exports',
  ...Object.fromEntries(OPS_VIEWS.map((view) => [view.key, view.label])),
};

/** Report types (owner-approved Reports redesign, 24 Oct 2026); the type of a report is derived, never in the URL. */
export const REPORT_TYPES: readonly ReportType[] = [
  { key: 'pla', label: 'Production loss (PLA)', views: ['daily', 'monthly', 'reconciliation', 'value', 'rate', 'plan', 'quality', 'transitions'] },
  { key: 'downtime', label: 'Downtime', views: ['production', 'shift', 'chronic', 'compliance'] },
  { key: 'reliability', label: 'Reliability & RCA', views: ['reliability', 'rca'] },
  { key: 'management', label: 'Management', views: ['scorecard', 'exports'] },
];

/** Reports opens on Daily production (owner D22, page 40 Ask 2); links that name a report keep it. */
export const DEFAULT_VIEW = 'daily';

/** The one report of a reader without analysis roles (owner D22, page 40 Ask 3): the shift handover, no money. */
export const OPERATOR_VIEW = 'shift';
const OPERATOR_TYPES: readonly ReportType[] = [{ key: 'downtime', label: 'Downtime', views: [OPERATOR_VIEW] }];

/** The `?view=` value when it names a report, else the default (old links keep their report). */
export function viewOf(value: string | null): string {
  return value && value in LABELS ? value : DEFAULT_VIEW;
}

/** The type a report belongs to. */
export function typeOfView(view: string): ReportType {
  return REPORT_TYPES.find((type) => type.views.includes(view)) ?? REPORT_TYPES[1];
}

/** The reports of one type, in menu order. */
export function reportsOfType(type: ReportType): ReportEntry[] {
  return type.views.map((key) => ({ key, label: LABELS[key] }));
}

/** The report opened when the user picks a type: its first report. */
export function firstViewOf(typeKey: string): string {
  return (REPORT_TYPES.find((type) => type.key === typeKey) ?? typeOfView(DEFAULT_VIEW)).views[0];
}

/** The report types a reader may open: every type for analysis roles, the Shift handover alone otherwise (Ask 3). */
export function reportTypesFor(canViewAnalysis: boolean): readonly ReportType[] {
  return canViewAnalysis ? REPORT_TYPES : OPERATOR_TYPES;
}

/** The report the page opens for this reader when the URL names none. */
export const defaultViewFor = (canViewAnalysis: boolean) => (canViewAnalysis ? DEFAULT_VIEW : OPERATOR_VIEW);
/** A report's name ("Daily production"). */
export const reportLabelOf = (view: string) => LABELS[view] ?? view;

/** The report type a sub-page path names (`/reports/pla`), among the reader's types; null when it names none. */
export function reportTypeOf(key: string | undefined, types: readonly ReportType[]): ReportType | null {
  return types.find((type) => type.key === key) ?? null;
}

/** The sub-page of a report type (owner 13 Dec 2026: `/reports` lists the types, each opens its own page). */
export const reportTypePath = (typeKey: string) => `/reports/${typeKey}`;
