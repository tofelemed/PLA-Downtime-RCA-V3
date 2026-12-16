import { lazy, Suspense, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuditPage, useAuditSummary } from '@/api/v2/queries/administration-audit';
import { useAssignableUsers } from '@/api/v2/queries/administration-users';
import { Skeleton } from '@/components/ui/skeleton';
import { ALL, type FilterOption } from '@/features/admin/shared/filter-select';
import { PageGate } from '@/features/admin/shared/page-gate';
import { usePlantDates } from '@/features/admin/shared/use-plant-dates';
import { useUrlFilters } from '@/features/admin/shared/use-url-filters';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import { DataTable } from '@/features/ux-kit/data-table';
import { PageDatesChip } from '@/features/ux-kit/global-window';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { ActivityCharts, ActivityTotal, ChartsToggle } from './components/activity-charts';
import { actionLabel, auditColumns, entityLabel } from './components/audit-columns';
import { AuditFilterRow } from './components/audit-filter-row';
import { ExportAuditButton } from './components/export-audit-button';
import { AUDIT_FILTER_DEFAULTS, toAuditFilters, type AuditUrlFilters, type AuditWindow } from './model/audit-filters';
import { entriesHelp } from './model/audit-help';
import { useAuditWindow } from './model/use-audit-window';

/** Work summary loads only when its view is opened. */
const WorkSummary = lazy(() => import('./work-summary').then((module) => ({ default: module.WorkSummary })));

const VIEWS = [
  { value: 'entries', label: 'Entries' },
  { value: 'work-summary', label: 'Work summary' },
] as const;

const optionsOf = (keys: readonly string[], label: (key: string) => string, allLabel: string): FilterOption[] => [
  { value: ALL, label: allLabel },
  ...keys.map((key) => ({ value: key, label: label(key) })),
];

/** The selected plant's audit trail (page 63): who changed what, and when. */
export function AuditPage() {
  const { canViewAuditLogs } = useCapabilities();
  return (
    <PageGate title="Audit log" allowed={canViewAuditLogs} deniedText="Your roles in this plant do not include Audit log." eyebrow="Administration">
      <AuditScreen />
    </PageGate>
  );
}

/**
 * "Administration" + "Audit log" (owner 14 Dec 2026): the views Entries · Work summary top right; the window is the
 * header's (a link's own dates apply until "Clear dates ×"), no date fields on the page.
 */
function AuditScreen() {
  const dates = usePlantDates();
  const auditWindow = useAuditWindow(dates.timezone);
  const [params] = useLatestSearchParams();
  const view = params.get('view') === 'work-summary' ? 'work-summary' : 'entries';
  const actions = (
    <>
      {auditWindow.fromLink && <PageDatesChip onClear={auditWindow.clearLink} testId="audit-link-dates" />}
      <ViewRow param="view" options={VIEWS} label="Audit log views" />
    </>
  );
  return (
    <Page width="wide">
      <PageHeader eyebrow="Administration" title="Audit log" breadcrumbs={false} actions={actions} />
      {view === 'entries' ? (
        <AuditEntries window={auditWindow.window} />
      ) : (
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <WorkSummary window={auditWindow.window} />
        </Suspense>
      )}
    </Page>
  );
}

/** The table's columns: plant times and the width. */
function useColumns() {
  const dates = usePlantDates();
  const wide = useMediaQuery('(min-width: 640px)', true);
  return useMemo(() => auditColumns({ formatDateTime: dates.dateTime, wide }), [dates, wide]);
}

const keysOf = (rows: readonly { key: string }[] | undefined): string[] => (rows ?? []).map((row) => row.key);
/** With no action picked and the switch off, the list waits for the window's actions (Ask 63.2). */
const needsPeriodActions = (values: AuditUrlFilters) => values.action === ALL && values.signins !== '1';

/** The window's summary, the list's request (changes first) and the list, with the state the table shows. */
function useAuditList(values: AuditUrlFilters, window: AuditWindow) {
  const summary = useAuditSummary({ from: window.from, to: window.to });
  const periodActions = keysOf(summary.data?.byAction);
  const request = toAuditFilters(values, periodActions, window);
  const waiting = needsPeriodActions(values) && !summary.data;
  const entries = useAuditPage(request.filters, { enabled: request.any && !waiting });
  // while the window's actions are read, the list shows the summary's own loading and error states
  const summaryStatus = { isLoading: summary.isLoading, isError: summary.isError, error: summary.error, onRetry: () => void summary.refetch(), isRefreshing: false };
  const status = waiting ? summaryStatus : request.any ? entries.status : undefined;
  return { summary, periodActions, request, waiting, rows: request.any ? entries.rows : [], pager: entries.pager, status };
}

/** The plant's members as the User filter's choices; a picked actor who is not among them stays selectable. */
function useUserOptions(picked: string): FilterOption[] {
  const users = useAssignableUsers();
  const items = users.data?.items ?? [];
  const known = picked === ALL || items.some((user) => user.id === picked);
  return [{ value: ALL, label: 'All users' }, ...items.map((user) => ({ value: user.id, label: user.name })), ...(known ? [] : [{ value: picked, label: 'Chosen user' }])];
}

/** Why Export is disabled when the request names nothing (UI review 63.9). */
const NOTHING_TO_EXPORT = 'Nothing to export for these filters.';

interface EntryListActionsProps {
  list: ReturnType<typeof useAuditList>;
  timezone: string;
  chartsOpen: boolean;
  onToggleCharts: () => void;
}

/**
 * The Entry list head's buttons (owner 16 Dec 2026): Show charts, then Export. Export stays with the list it exports
 * (UI review 63.9): disabled while the window's actions load, and with its reason while the window has only sign-ins
 * and views and the switch is off (the list reads its empty text).
 */
function EntryListActions({ list, timezone, chartsOpen, onToggleCharts }: EntryListActionsProps) {
  const nothing = !list.waiting && !list.request.any;
  return (
    <>
      <ChartsToggle open={chartsOpen} onToggle={onToggleCharts} />
      <ExportAuditButton filters={list.request.filters} timezone={timezone} waiting={list.waiting} reason={nothing ? NOTHING_TO_EXPORT : null} />
    </>
  );
}

/** Entries (owner 16 Dec 2026): one card — the window's total in the head, the charts and the filter row inside it above the table. */
function AuditEntries({ window }: { window: AuditWindow }) {
  const navigate = useNavigate();
  const here = useCurrentAddress();
  const dates = usePlantDates();
  const [values, setValues] = useUrlFilters(AUDIT_FILTER_DEFAULTS);
  const [chartsOpen, setChartsOpen] = useState(false);
  const list = useAuditList(values, window);
  const columns = useColumns();
  const users = useUserOptions(values.user);
  const actions = optionsOf(list.periodActions, actionLabel, 'All actions');
  const entities = optionsOf(keysOf(list.summary.data?.byEntityType), entityLabel, 'All records');
  return (
    <Section framed title="Entry list" titleAside={<ActivityTotal summary={list.summary} />} help={entriesHelp()} actions={<EntryListActions list={list} timezone={dates.timezone} chartsOpen={chartsOpen} onToggleCharts={() => setChartsOpen((open) => !open)} />} attributes={{ 'data-testid': 'audit-entries' }}>
      {chartsOpen && <ActivityCharts summary={list.summary} />}
      <AuditFilterRow values={values} users={users} actions={actions} entities={entities} onChange={setValues} />
      <DataTable
        caption="Audit entries"
        columns={columns}
        rows={list.rows}
        getRowKey={(entry) => entry.id}
        pager={list.pager}
        status={list.status}
        density="compact"
        empty={{ title: 'No entries', text: 'Nothing was recorded for these filters.' }}
        onRowClick={(entry) => navigate(withReturnTo(`/audit/${entry.id}`, here))}
        rowLabel={(entry) => `Open entry: ${actionLabel(entry.action)} ${entityLabel(entry.entityType)}`}
      />
    </Section>
  );
}
