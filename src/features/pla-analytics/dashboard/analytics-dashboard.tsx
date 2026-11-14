import { useMemo } from 'react';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { DataState } from '@/features/ux-kit/data-state';
import { Page } from '@/features/ux-kit/page-layout';
import { EventHubEnvProvider } from '@/features/event-hub/event-hub-env';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useAuth } from '@/contexts/AuthContext';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { DashboardBand } from './dashboard-band';
import { dashboardNodeText, dashboardNoteText } from './dashboard-node';
import { DashboardHeader } from './dashboard-header';
import { useDashboardScope } from './use-dashboard-scope';
import { DowntimeSection } from './downtime-section';
import { OeeSection } from './oee-section';
import { ProductionPlanSection } from './production-plan-section';
import { LatestEvents } from './latest-events';
import { ReconciliationTiles } from './reconciliation-tiles';
import { ReliabilitySection } from './reliability-section';

/**
 * Dashboard (plan 3.6 step 3; page 39): the header's hierarchy node over a rolling window, approved revisions only —
 * production against plan, OEE (page 5's not-available line on a declared plant), downtime, asset reliability, the
 * periods to reconcile and the latest loss events. Every card is a server snapshot of the same scope, appears as soon as
 * its own figures arrive and has one help; every tile drills to its rows with "Approved only" (`dashboard-drills.ts`).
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
  const { key, setKey, scope, node, orgOnly } = useDashboardScope();
  const { session } = useAuth();
  const { selection } = usePlantSelection();
  const env = useEventHubEnv();
  const plantName = selection?.tenant?.name ?? session?.tenant?.name ?? 'your plant';
  const names = { plantName, unitName: env.unitName };
  const nodeText = dashboardNodeText(selection, names);
  const snapshot = useMemo(
    () => ({ scopeLabel: `${nodeText} · ${scope.windowLabel}`, timezone: env.timezone, timezoneIsFallback: env.timezoneIsFallback }),
    [nodeText, scope.windowLabel, env.timezone, env.timezoneIsFallback],
  );
  return (
    <Page width="wide">
      <DashboardHeader />
      <div className="space-y-6" data-testid="analytics-dashboard">
        <DashboardBand nodeText={nodeText} note={dashboardNoteText(selection, { ...names, orgOnly })} orgOnly={orgOnly} window={key} onWindow={setKey} />
        <AnalysisSnapshotContext.Provider value={snapshot}>
          <ProductionPlanSection scope={scope} node={node} />
          <OeeSection scope={scope} node={node} />
          <DowntimeSection scope={scope} assetId={node.assetId} />
          <ReliabilitySection scope={scope} node={node} />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ReconciliationTiles scope={scope} />
            <LatestEvents scope={scope} />
          </div>
        </AnalysisSnapshotContext.Provider>
      </div>
    </Page>
  );
}
