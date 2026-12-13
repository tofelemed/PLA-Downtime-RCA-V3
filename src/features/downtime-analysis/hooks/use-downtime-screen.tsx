import { useMemo, useState, type ReactNode } from 'react';
import type { ProductionEventView } from '@/api/v2/types/events';
import type { DowntimeView } from '@/features/analysis-navigation/analysis-pages';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { SnapshotBadge } from '../components/snapshot-badge';
import { pageBundleQuery } from '../model/bundle-views';
import { overviewFilters } from '../model/overview-grain';
import { downtimeViewsOf } from '../model/page-modes';
import { downtimePageSettings } from '../model/page-settings';
import { useCausesMode } from './use-causes-mode';
import { useDowntimeBundle, type DowntimeBundleResult } from './use-downtime-bundle';
import { useDowntimeFilters } from './use-downtime-filters';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

function withAnalysis(params: URLSearchParams, mode: string): URLSearchParams {
  const next = new URLSearchParams(params);
  next.set('analysis', mode);
  return next;
}

type Settings = ReturnType<typeof downtimePageSettings>;

/**
 * The page snapshot's badge for its first snapshot card, or none: pages without the snapshot, and the previous-period
 * comparison (each window states its own approval). Every snapshot card has its help button, so no ⓘ beside the badge.
 */
function statusOf(view: DowntimeView, settings: Settings, response: DowntimeBundleResult['data'], approvedOnly: boolean): ReactNode {
  if (!settings.bundled || !response || (view === 'trends' && settings.mode === 'calendar')) return undefined;
  return <SnapshotBadge response={response} approvedOnly={approvedOnly} />;
}

/**
 * Everything one Downtime page needs: the filters, its settings and row of views, the page snapshot and — built once —
 * the snapshot's status badge for the page's first snapshot card (page 13 ruling 8). `waiting`: Causes & Pareto does not
 * know its default view yet (page 15 ruling 3). The Overview's snapshot steps its trend by the window (`overviewFilters`).
 */
export function useDowntimeScreen(view: DowntimeView) {
  const env = useEventHubEnv();
  const { filters, change, clearDates } = useDowntimeFilters();
  const [params] = useLatestSearchParams();
  const [closing, setClosing] = useState<ProductionEventView | null>(null);
  const [coding, setCoding] = useState<ProductionEventView | null>(null);
  const causes = useCausesMode(filters.unitIds[0]);
  const settings = downtimePageSettings(view, view === 'causes' ? withAnalysis(params, causes.mode) : params);
  const views = downtimeViewsOf(view, { isDeclared: causes.isDeclared });
  const snapshotFilters = useMemo(() => (view === 'overview' ? overviewFilters(filters) : filters), [view, filters]);
  const bundle = useDowntimeBundle(pageBundleQuery(snapshotFilters, view, settings.mode), env.timezone, settings.bundled);
  const status = statusOf(view, settings, bundle.data, filters.approvedOnly);
  return {
    env, filters, change, clearDates, params, settings, views, bundle, status, waiting: view === 'causes' && causes.waiting,
    closing, setClosing, coding, setCoding,
  };
}
