import { Skeleton } from '@/components/ui/skeleton';
import { KpiCard, KpiCardGrid, type KpiCardProps } from '@/features/ux-kit/kpi-card';
import { ActionIcon, EntityIcon, StatusIcon } from '@/lib/icons';
import type { AnalyticsScope } from '../model/analytics-scope';
import type { DashboardNode } from '../model/dashboard-scope';
import { downtimeTileDrill, oeeTileDrill, overdueTileDrill, planTileDrill, rcaTileDrill } from './dashboard-drills';
import { downtimeHref } from './dashboard-links';
import type { OverviewIcon } from './overview-cards';
import { useOverviewCards, type OverviewCardState } from './use-overview-cards';

const ICONS: Readonly<Record<OverviewIcon, KpiCardProps['icon']>> = {
  output: EntityIcon.plant,
  belowPlan: EntityIcon.downtime,
  unexplained: EntityIcon.reconciliation,
  oee: EntityIcon.oee,
  availability: StatusIcon.time,
  unplanned: EntityIcon.stop,
  stops: ActionIcon.stop,
  investigations: EntityIcon.rcaCase,
  actions: EntityIcon.task,
  periods: EntityIcon.plan,
};

const DOWNTIME_METRIC: Readonly<Record<string, string>> = { availability: 'scheduled_availability', unplanned: 'downtime_unplanned', stops: 'stop_count' };

/** Where each card opens: the rows behind its figure, through the Dashboard's existing drill builders (approved only). */
function cardHref(id: string, scope: AnalyticsScope): string {
  if (id === 'actual' || id === 'shortfall') return String(planTileDrill(scope, id).to);
  if (id === 'unexplained') return String(planTileDrill(scope, 'unexplained').to);
  if (id === 'oee') return String(oeeTileDrill(scope).to);
  if (id in DOWNTIME_METRIC) return String(downtimeTileDrill(scope, DOWNTIME_METRIC[id])?.to ?? downtimeHref(scope));
  if (id === 'overdueInvestigations') return String(rcaTileDrill('overdue').to);
  if (id === 'overdueActions') return String(rcaTileDrill('overdueActions').to);
  return String(overdueTileDrill(scope).to);
}

function cardValue(card: OverviewCardState) {
  if (card.loading) return <Skeleton className="h-7 w-20" />;
  return card.failed ? null : card.value;
}

function cardCaption(card: OverviewCardState): string {
  return card.failed ? `${card.caption} · could not load this figure; reload the page to try again` : card.caption;
}

/**
 * The Overview's KPI strip (owner P01 D1): ten cards, five a row — production and efficiency, then losses and
 * follow-up. Label, icon and value only; the meaning and supporting figures are the hover line; each card opens its rows.
 */
export function OverviewKpis({ scope, node }: { scope: AnalyticsScope; node: DashboardNode }) {
  const cards = useOverviewCards(scope, node);
  return (
    <KpiCardGrid testId="overview-kpis">
      {cards.map((card) => (
        <KpiCard
          key={card.id}
          label={card.label}
          value={cardValue(card)}
          to={cardHref(card.id, scope)}
          icon={ICONS[card.icon]}
          iconTone={card.iconTone}
          caption={cardCaption(card)}
          alert={card.alert}
          testId={`overview-card-${card.id}`}
        />
      ))}
    </KpiCardGrid>
  );
}
