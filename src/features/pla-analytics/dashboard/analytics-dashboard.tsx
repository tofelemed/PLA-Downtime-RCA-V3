import { useMemo } from 'react';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { DataState } from '@/features/ux-kit/data-state';
import { Page } from '@/features/ux-kit/page-layout';
import { EventHubEnvProvider } from '@/features/event-hub/event-hub-env';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useAuth } from '@/contexts/AuthContext';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { windowPresetOf } from '@/features/ux-kit/global-window';
import { dashboardNodeText, dashboardNoteText } from './dashboard-node';
import { DashboardHeader } from './dashboard-header';
import { useDashboardScope } from './use-dashboard-scope';
import { LatestEvents } from './latest-events';
import { OverviewKpis } from './overview-kpis';
import { PlanPanel } from './plan-panel';

/**
 * Dashboard (owner P01 D1, 12 Dec 2026): the slim plant overview over the header's hierarchy node and time window,
 * approved revisions only — ten KPI cards (production, OEE, availability, downtime, follow-up), the Plan vs production
 * trend and the latest loss events. Every card opens the rows behind it; the module pages hold the rest.
 */
export function AnalyticsDashboard() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its dashboard." />;
  return (
    <EventHubEnvProvider tenantId={tenantId}>
      <DashboardScreen />
    </EventHubEnvProvider>
  );
}

function DashboardScreen() {
  const { key, scope, node, orgOnly } = useDashboardScope();
  const { session } = useAuth();
  const { selection } = usePlantSelection();
  const env = useEventHubEnv();
  const plantName = selection?.tenant?.name ?? session?.tenant?.name ?? 'your plant';
  const names = { plantName, unitName: env.unitName };
  const nodeText = dashboardNodeText(selection, names);
  const note = dashboardNoteText(selection, { ...names, orgOnly });
  const snapshot = useMemo(
    () => ({ scopeLabel: `${nodeText} · ${windowPresetOf(key).label}`, timezone: env.timezone, timezoneIsFallback: env.timezoneIsFallback }),
    [nodeText, key, env.timezone, env.timezoneIsFallback],
  );
  return (
    <Page width="wide">
      <DashboardHeader />
      <div className="space-y-4" data-testid="analytics-dashboard">
        {note && (
          <p className="text-xs text-muted-foreground" data-testid={orgOnly ? 'dashboard-org-note' : 'dashboard-asset-note'}>
            {note}
          </p>
        )}
        <AnalysisSnapshotContext.Provider value={snapshot}>
          <OverviewKpis scope={scope} node={node} />
          <PlanPanel scope={scope} />
          <LatestEvents scope={scope} />
        </AnalysisSnapshotContext.Provider>
      </div>
    </Page>
  );
}
