import { useContext } from 'react';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { useReconciliationStatus } from '@/api/v2/queries/pla-analytics';
import type { ReconciliationStatusView } from '@/api/v2/types/pla-analytics';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { GRID_WORKFLOW_LABELS, RECONCILIATION_AGE_LABELS, RESIDUAL_LABELS } from '@/features/ux-kit/labels';
import { plural } from '@/features/ux-kit/format/plural';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { useReportChrome } from '../components/use-report-chrome';
import { statusQuery, type AnalyticsScope } from '../model/analytics-scope';
import { statusCardHelp } from '../model/reconciliation-help';
import { OverdueCard } from './overdue-card';
import { CountRow } from './status-counts';

const TITLE = 'Reconciliation status and age';

interface StatusTexts {
  onPla: boolean;
  help?: CardHelpContent;
  note?: string;
  info?: string;
}

/**
 * Reports: the counts sentence as the ⓘ (until its own phase, ruling 18). PLA page (snapshot context): the card's help
 * (owner D10, ruling 17); the title is read by screen readers only and the period count is on the first row (ruling 3).
 */
function useStatusTexts(data: ReconciliationStatusView | undefined): StatusTexts {
  const { number } = useNumberFormat();
  const report = useReportChrome();
  const onPla = useContext(AnalysisSnapshotContext) !== null;
  if (!data) return { onPla };
  if (onPla) return { onPla, help: statusCardHelp(data, number) };
  const limits = `not submitted ${number(data.sla.submitWithinHours)} h or not approved ${number(data.sla.approveWithinHours)} h after the production day ended (time waiting for data not counted)`;
  const note = `${number(data.periods)} periods · overdue = ${limits} · ${number(data.waitingForData)} waiting for data · ${number(data.rejectionEscalated)} escalated after repeated rejections.`;
  return { onPla, note, info: report ? note : undefined };
}

function StatusRows({ data, onPla }: { data: ReconciliationStatusView; onPla: boolean }) {
  const { number } = useNumberFormat();
  const workflow = onPla ? `Workflow (${plural(data.periods, 'period', 'periods', number)})` : 'Workflow';
  return (
    <div className="space-y-3" data-testid="reconciliation-status" data-overdue={data.overdueCount}>
      <CountRow title={workflow} testId="workflow-count" linked items={data.workflow.map((w) => ({ key: w.state, label: GRID_WORKFLOW_LABELS[w.state], count: w.periods }))} />
      <CountRow title="Unaccounted" testId="residual-count" linked items={data.residual.map((r) => ({ key: r.state, label: RESIDUAL_LABELS[r.state], count: r.periods }))} />
      <CountRow title="Age (not approved)" testId="age-count" items={data.ages.map((a) => ({ key: a.key, label: RECONCILIATION_AGE_LABELS[a.key] ?? a.label, count: a.periods }))} />
      {onPla && <CountRow title="Held up" testId="held-count" items={[{ key: 'waiting', label: 'Waiting for data', count: data.waitingForData }, { key: 'escalated', label: 'Escalated after rejections', count: data.rejectionEscalated }]} />}
    </div>
  );
}

/**
 * Reconciliation status and age (AN02): periods per workflow and residual state of their current revision and the age
 * of the periods not approved since they ended — the server's counts; a non-zero workflow or Unaccounted count opens
 * the cross-plan list of its periods (UX D-6). The counts leave no period out, so no incomplete note (ruling 4). The
 * overdue periods are their own card (ruling 5). Shared with the Reports "Reconciliation" view (ruling 18).
 */
export function ReconciliationTab({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useReconciliationStatus(statusQuery(scope), env.timezone);
  const data = query.data?.data;
  const { onPla, help, note, info } = useStatusTexts(data);
  return (
    <div className="space-y-4">
      <AnalyticsCard
        title={TITLE}
        testId="pla-reconciliation"
        query={query}
        response={query.data}
        approvedOnly={scope.approvedOnly}
        isEmpty={data?.periods === 0}
        emptyText="No production periods in this scope."
        note={note}
        info={info}
        help={help}
        titleHidden={onPla}
        sharedNote={onPla}
      >
        {data && <StatusRows data={data} onPla={onPla} />}
      </AnalyticsCard>
      {data && data.periods > 0 && <OverdueCard data={data} scope={scope} onPla={onPla} />}
    </div>
  );
}
