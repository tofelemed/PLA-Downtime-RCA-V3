import { useReconciliationStatus } from '@/api/v2/queries/pla-analytics';
import type { ReconciliationStatusView } from '@/api/v2/types/pla-analytics';
import { Skeleton } from '@/components/ui/skeleton';
import { NoPlanLink } from '@/features/month-close/components/no-plan-notice';
import { COVER_PHRASE } from '@/features/month-close/model/close-blockers';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { GRID_WORKFLOW_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { statusQuery, type AnalyticsScope } from '../model/analytics-scope';
import { CardLink } from './card-link';
import { overdueTileDrill, workflowTileDrill } from './dashboard-drills';
import { reconciliationHelp } from './dashboard-help';
import { plaHref } from './dashboard-links';
import { KpiTile, KpiTileRow } from './kpi-tile';

const STATES = ['none', 'draft', 'in_review', 'stale', 'approved'] as const;

function Count({ count, testId, stateKey }: { count: number; testId: string; stateKey?: string }) {
  const { number } = useNumberFormat();
  return (
    <span data-testid={testId} data-count={count} data-key={stateKey}>
      {number(count)}
    </span>
  );
}

/** One tile per workflow state, zeros included, then Overdue; each opens its periods (page 39 rulings 8, 12, 23). */
function Tiles({ scope, data }: { scope: AnalyticsScope; data: ReconciliationStatusView }) {
  return (
    <KpiTileRow className="xl:grid-cols-3">
      {data.workflow.map((w) => (
        <KpiTile
          key={w.state}
          spec={{ title: GRID_WORKFLOW_LABELS[w.state] }}
          value={<Count count={w.periods} testId="dashboard-workflow" stateKey={w.state} />}
          drill={workflowTileDrill(scope, w.state)}
          stacked
          testId={`dashboard-workflow-${w.state}-tile`}
        />
      ))}
      <KpiTile spec={{ title: 'Overdue' }} value={<Count count={data.overdueCount} testId="dashboard-overdue" />} drill={overdueTileDrill(scope)} stacked testId="dashboard-overdue-tile" />
    </KpiTileRow>
  );
}

/**
 * "12 periods without an approved plan or declared target are not counted · Plans ↗" when the report left any out (owner
 * D22, Ask 3), in the month close's one phrase (UI review 39.1, D21).
 */
function UncoveredLine({ count }: { count: number | undefined }) {
  const { number } = useNumberFormat();
  if (!count) return null;
  const text = count === 1 ? `${number(1)} period without ${COVER_PHRASE} is not counted` : `${number(count)} periods without ${COVER_PHRASE} are not counted`;
  return (
    <p data-testid="dashboard-uncovered">
      <NoPlanLink text={text} />
    </p>
  );
}

/**
 * Reconciliation of the window: periods per workflow state and the overdue count — the server's counts of the periods My
 * work and Month close count (owner D22, page 39 Ask 3) — each opening its periods; the others named once under them.
 */
export function ReconciliationTiles({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useReconciliationStatus(statusQuery(scope), env.timezone);
  const data = query.data?.data;
  const emptyText = `No production periods in the ${scope.windowLabel.toLowerCase()}.`;
  const link = <CardLink to={plaHref(scope, '/pla-analytics/reconciliation')} label="Reconciliation & data quality" testId="dashboard-reconciliation-link" />;
  return (
    <Section framed title="Reconciliation" actions={link} help={reconciliationHelp(STATES)} className="overflow-x-clip">
      <div className="space-y-3" data-testid="dashboard-reconciliation">
        {query.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <DataState state={dataStateOf(query, { isEmpty: data?.periods === 0 })} error={query.error} detail={emptyText} onRetry={() => query.refetch()}>
            {data && <Tiles scope={scope} data={data} />}
          </DataState>
        )}
        {data && <UncoveredLine count={data.uncoveredPeriods} />}
      </div>
    </Section>
  );
}
