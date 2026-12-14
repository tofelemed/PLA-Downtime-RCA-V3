import type { RcaCaseSummaryCounts } from '@/api/v2/types/rca';
import { useRcaSummary } from '@/api/v2/queries/rca-cases';
import { DataState } from '@/features/ux-kit/data-state';
import { KpiCard, type KpiCardProps } from '@/features/ux-kit/kpi-card';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { EntityIcon, StatusIcon } from '@/lib/icons';

type KpiKey = 'open' | 'closureReview' | 'overdue' | 'critical' | 'overdueActions' | 'effectivenessPending';

interface KpiSpec {
  key: KpiKey;
  label: string;
  icon: KpiCardProps['icon'];
  iconTone: KpiCardProps['iconTone'];
  caption: string;
  /** the filtered list the count opens (owner P03 §10 item 1) */
  to: string;
}

/** The six counts of the register (owner P03 D2): label + icon + value, the meaning on hover, each opening its list. */
const CASE_KPIS: readonly KpiSpec[] = [
  { key: 'open', label: 'Open investigations', icon: EntityIcon.rcaCase, iconTone: 'action', caption: 'Investigations from Draft to Closure review.', to: '/rca?open=true' },
  { key: 'closureReview', label: 'Awaiting closure approval', icon: EntityIcon.approvals, iconTone: 'info', caption: 'In Closure review: an independent manager approver decides.', to: `/rca?${new URLSearchParams({ status: 'Closure Review' }).toString()}` },
  { key: 'overdue', label: 'Past target date', icon: StatusIcon.time, iconTone: 'warning', caption: 'Open investigations whose target close day has ended.', to: '/rca?due=overdue' },
  { key: 'critical', label: 'Open critical', icon: StatusIcon.warning, iconTone: 'neutral', caption: 'Open investigations with priority Critical.', to: '/rca?priority=Critical&open=true' },
  { key: 'overdueActions', label: 'Overdue actions', icon: StatusIcon.error, iconTone: 'warning', caption: 'Open actions past their due day, everyone’s.', to: '/rca?tab=actions&mine=false&overdue=true' },
  { key: 'effectivenessPending', label: 'Effectiveness pending', icon: StatusIcon.pending, iconTone: 'neutral', caption: 'Actions waiting for their verification verdict, everyone’s.', to: '/rca?tab=actions&mine=false&effectiveness=pending' },
];

/** The server's count for one card; Awaiting closure approval is the Closure review row of `byStatus` (0 without one). */
function kpiCount(summary: RcaCaseSummaryCounts, key: KpiKey): number {
  if (key === 'closureReview') return summary.byStatus.find((row) => row.status === 'Closure Review')?.count ?? 0;
  return summary[key];
}

/**
 * The Investigations tab's KPI row (owner P03 D2, D3): the counts of `GET /v2/rcas/summary` for the header unit (the whole
 * plant without one), live when the header unit changes. Nothing is counted in the browser.
 */
export function CaseKpis({ unitId }: { unitId: string | null }) {
  const { number } = useNumberFormat();
  const summary = useRcaSummary(unitId);
  if (summary.isError) return <DataState state="error" error={summary.error} onRetry={() => void summary.refetch()} />;
  const data = summary.data;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" data-testid="case-kpis">
      {CASE_KPIS.map((kpi) => (
        <KpiCard
          key={kpi.key}
          label={kpi.label}
          value={data ? number(kpiCount(data, kpi.key)) : null}
          to={kpi.to}
          icon={kpi.icon}
          iconTone={kpi.iconTone}
          caption={kpi.caption}
          testId={`case-kpi-${kpi.key}`}
        />
      ))}
    </div>
  );
}
