import { lazy, Suspense } from 'react';
import { useOeeReport } from '@/api/v2/queries/reports';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { OeeReportView } from '@/api/v2/types/reports';
import { Skeleton } from '@/components/ui/skeleton';
import { useScopeDeclared } from '@/features/accounting-mode/use-scope-declared';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { Section } from '@/features/ux-kit/page-layout';
import { useCalendarPreference } from '@/lib/dates';
import { ReadingsNote } from '../components/readings-note';
import { SnapshotStatus } from '../components/snapshot-status';
import { oeeQuery, type AnalyticsScope } from '../model/analytics-scope';
import type { DashboardNode } from '../model/dashboard-scope';
import { CardLink } from './card-link';
import { oeeTileDrill } from './dashboard-drills';
import { dashboardBasis, oeeHelp } from './dashboard-help';
import { reportsHref } from './dashboard-links';
import { OeeTiles } from './oee-tiles';
import { OPERATIONAL_LABEL, RECONCILED_LABEL } from './oee-tile-model';

export { OeeTiles } from './oee-tiles';

const OeeTrendChart = lazy(() => import('../charts/oee-trend-chart').then((m) => ({ default: m.OeeTrendChart })));

/** The incomplete note, the five tiles drilling to PLA › OEE and the trend at full width. */
function OeeBody({ scope, response }: { scope: AnalyticsScope; response: AnalyticsResponse<OeeReportView> | undefined }) {
  return (
    <>
      <SnapshotStatus response={response} approvedOnly />
      <ReadingsNote report={response?.data} />
      <OeeTiles scope={scope} drill={oeeTileDrill(scope)} />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <OeeTrendChart scope={scope} />
      </Suspense>
    </>
  );
}

/**
 * The OEE card (page 39 rulings 6, 22; owner D22 Ask 2): operational OEE with its components and the reconciled PLA OEE,
 * then the trend. A unit that declares its losses shows OEE from its meter readings, labelled so (owner decision
 * 2026-12-08, superseding Ask 2's not-available line). "Where production was lost" sits in Production vs plan (ruling 5).
 */
export function OeeSection({ scope, node }: { scope: AnalyticsScope; node: DashboardNode }) {
  const { canViewAnalysis } = useCapabilities();
  // F10: a unit's own mode, else whether any unit of the plant is declared (4.10b)
  const mode = useScopeDeclared(node.unitId ? [node.unitId] : []);
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const lead = useOeeReport(oeeQuery(scope, 'unit', 'operational'), env.timezone);
  const labels = { operational: lead.data?.data.label ?? OPERATIONAL_LABEL, reconciled: RECONCILED_LABEL };
  const basis = lead.data ? dashboardBasis(scope, lead.data.asOf, { timeZone: env.timezone, ...pref }) : null;
  const link = canViewAnalysis ? <CardLink to={reportsHref(scope, 'production')} label="OEE and downtime report" testId="dashboard-oee-report-link" /> : undefined;
  return (
    <Section framed title="OEE" actions={link} help={oeeHelp({ labels, basis, declared: mode.declared })} className="overflow-x-clip">
      <div className="space-y-4" data-testid="dashboard-oee">
        <OeeBody scope={scope} response={lead.data} />
      </div>
    </Section>
  );
}
