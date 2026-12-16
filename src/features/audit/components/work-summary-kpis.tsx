import { useLocation } from 'react-router-dom';
import type { ActivitySummaryView } from '@/api/v2/types/activity-summary';
import { KpiCard, type KpiCardProps } from '@/features/ux-kit/kpi-card';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { EntityIcon, StatusIcon } from '@/lib/icons';

interface KpiSpec {
  key: string;
  label: string;
  value: number;
  icon: KpiCardProps['icon'];
  iconTone: KpiCardProps['iconTone'];
  caption: string;
  to?: string;
}

/**
 * The work items' cards: created, still open, overdue. Static: the Tasks and RCA lists do not filter by creation date,
 * so no list holds these counts (page 63 ruling 12).
 */
function workItemKpis(data: ActivitySummaryView): KpiSpec[] {
  const { rcaCases, tasks } = data;
  return [
    { key: 'rca-total', label: 'Investigations created', value: rcaCases.total, icon: EntityIcon.rcaCase, iconTone: 'action', caption: 'Investigations created in the window.' },
    { key: 'rca-open', label: 'Investigations open', value: rcaCases.open, icon: StatusIcon.pending, iconTone: 'neutral', caption: 'Of those created, not yet closed or published.' },
    { key: 'rca-overdue', label: 'Investigations overdue', value: rcaCases.overdue, icon: StatusIcon.time, iconTone: 'warning', caption: 'Of those created, still open after their target close day.' },
    { key: 'task-total', label: 'Tasks created', value: tasks.total, icon: EntityIcon.task, iconTone: 'action', caption: 'Tasks created in the window.' },
    { key: 'task-open', label: 'Tasks open', value: tasks.open, icon: StatusIcon.pending, iconTone: 'neutral', caption: 'Of those created, not yet completed or cancelled.' },
    { key: 'task-overdue', label: 'Tasks overdue', value: tasks.overdue, icon: StatusIcon.time, iconTone: 'warning', caption: 'Of those created, still open after their due date.' },
  ];
}

/** The same window's Entries view: the audit total is that list's total. */
function useEntriesLink(): string {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  params.delete('view');
  const query = params.toString();
  return query ? `/audit?${query}` : '/audit';
}

/**
 * Work summary's totals (owner 16 Dec 2026): label + icon + value, the meaning on hover; the audit total opens the
 * Entries view of the same window. All counted on the server.
 */
export function WorkSummaryKpis({ data }: { data: ActivitySummaryView }) {
  const { number } = useNumberFormat();
  const entries = useEntriesLink();
  const audit: KpiSpec[] = data.audit
    ? [{ key: 'audit-total', label: 'Audit entries', value: data.audit.total, icon: EntityIcon.audit, iconTone: 'neutral', caption: 'Every entry in the window, sign-ins and views included.', to: entries }]
    : [];
  const kpis = [...workItemKpis(data), ...audit];
  return (
    <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${kpis.length > 6 ? 'xl:grid-cols-7' : 'xl:grid-cols-6'}`} data-testid="work-summary-kpis">
      {kpis.map(({ key, value, ...kpi }) => (
        <KpiCard key={key} {...kpi} value={number(value)} testId={`work-kpi-${key}`} />
      ))}
    </div>
  );
}
