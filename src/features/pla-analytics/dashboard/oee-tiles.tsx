import { useOeeReport } from '@/api/v2/queries/reports';
import { Skeleton } from '@/components/ui/skeleton';
import { DataState } from '@/features/ux-kit/data-state';
import { ProvisionalMark } from '@/features/ux-kit/report-look';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useCalendarPreference } from '@/lib/dates';
import { oeeQuery, type AnalyticsScope, type OeePolicy } from '../model/analytics-scope';
import { findKpi } from '../model/display';
import { reportText } from '../model/report-text';
import { useReportChrome } from '../components/use-report-chrome';
import { sharedReasonLine, sharedUnavailableReason, unavailableReason } from './kpi-unavailable';
import { KpiTile, KpiTileRow, type KpiDrill } from './kpi-tile';
import { OEE_TILES, oeeTileSpec, oeeTileValue } from './oee-tile-model';

function useOeeFigures(scope: AnalyticsScope, policy: OeePolicy, enabled = true) {
  const env = useEventHubEnv();
  const query = useOeeReport(enabled ? oeeQuery(scope, 'unit', policy) : null, env.timezone);
  return { query, isLoading: query.isLoading, total: query.data?.data.total };
}

/** A tile's figure; on the Reports page with Revision = Provisional, a marker when the server marks it provisional. */
function TileValue({ text, provisional }: { text: string | null; provisional: boolean }) {
  return (
    <>
      <span data-testid="oee-tile-value">{text ?? '—'}</span>
      <ProvisionalMark when={provisional} />
    </>
  );
}

export interface OeeTilesProps {
  scope: AnalyticsScope;
  /** the daily report: the four operational tiles only, and the reconciled OEE is not asked */
  operationalOnly?: boolean;
  /** opt-in (the Dashboard, page 39 ruling 8): every tile's drill, the tiles stacked so the drills line up */
  drill?: KpiDrill;
}

/**
 * The OEE tiles of the scope: operational OEE with its components and the reconciled PLA OEE (the Dashboard and the daily
 * report). No tile has an ⓘ: what each figure means is in its card's help (page 39 W5). A missing value shows "—" with
 * the server's reason as its caption, said once under the row when every tile shares it (ruling 11). On the Reports page
 * the titles drop "Operational" and "(ISO 22400)".
 */
export function OeeTiles({ scope, operationalOnly = false, drill }: OeeTilesProps) {
  const { digits } = useCalendarPreference();
  const report = useReportChrome();
  const operational = useOeeFigures(scope, 'operational');
  const reconciled = useOeeFigures(scope, 'reconciled', !operationalOnly);
  const asked = operationalOnly ? [operational] : [operational, reconciled];
  const failed = asked.find((figures) => figures.query.isError);
  if (failed) return <DataState state={dataStateOf(failed.query)} error={failed.query.error} onRetry={() => asked.forEach((figures) => figures.query.refetch())} />;
  const tiles = operationalOnly ? OEE_TILES.filter((def) => def.id !== 'reconciled') : OEE_TILES;
  const loading = asked.some((figures) => figures.isLoading);
  const views = tiles.map((def) => findKpi((def.id === 'reconciled' ? reconciled : operational).total, def.metric));
  const shared = loading ? null : sharedUnavailableReason(views);
  const line = sharedReasonLine(shared);
  return (
    <div className="space-y-2">
      <KpiTileRow>
        {tiles.map((def, i) => {
          const view = views[i];
          const figures = def.id === 'reconciled' ? reconciled : operational;
          const value = figures.isLoading ? <Skeleton className="h-8 w-20" /> : <TileValue text={oeeTileValue(view, digits)} provisional={view?.quality === 'provisional'} />;
          const spec = oeeTileSpec(def);
          const caption = figures.isLoading || shared ? undefined : (unavailableReason(view) ?? undefined);
          return <KpiTile key={def.id} spec={report ? { title: reportText(spec.title) } : spec} value={value} testId={`dashboard-oee-${def.id}-tile`} caption={caption} drill={drill} stacked={Boolean(drill)} />;
        })}
      </KpiTileRow>
      {line && (
        <p className="text-xs font-medium text-muted-foreground" data-testid="kpi-shared-reason">
          {line}
        </p>
      )}
    </div>
  );
}
