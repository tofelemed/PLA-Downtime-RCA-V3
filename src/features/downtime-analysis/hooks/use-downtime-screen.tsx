import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { reportSnapshot } from '@/api/v2/queries/reports';
import type { ProductionEventView } from '@/api/v2/types/events';
import type { DowntimeView } from '@/features/analysis-navigation/analysis-pages';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { SnapshotBadge } from '../components/snapshot-badge';
import { pageBundleQuery } from '../model/bundle-views';
import { reportBase } from '../model/downtime-filters';
import { DOWNTIME_MODES } from '../model/page-modes';
import { downtimePageSettings } from '../model/page-settings';
import { useCausesMode } from './use-causes-mode';
import { useDowntimeBundle, type DowntimeBundleResult } from './use-downtime-bundle';
import { useDowntimeFilters } from './use-downtime-filters';

function withAnalysis(params: URLSearchParams, mode: string): URLSearchParams {
  const next = new URLSearchParams(params);
  next.set('analysis', mode);
  return next;
}

/** The chosen option of the page's mode select in words (the band's phone summary). */
function modeTextOf(view: DowntimeView, params: URLSearchParams, fallback: string | undefined): string | undefined {
  const spec = DOWNTIME_MODES[view];
  if (!spec) return undefined;
  const value = params.get(spec.param) ?? fallback;
  return (spec.options.find((option) => option.value === value) ?? spec.options[0]).label;
}

type Settings = ReturnType<typeof downtimePageSettings>;

/**
 * The page snapshot's badge for its first snapshot card, or none: pages without the snapshot, and the previous-period
 * comparison (each window states its own approval). Cards not yet on card help keep the runs behind its ⓘ.
 */
function statusOf(view: DowntimeView, settings: Settings, response: DowntimeBundleResult['data'], approvedOnly: boolean): ReactNode {
  if (!settings.bundled || !response || (view === 'trends' && settings.mode === 'calendar')) return undefined;
  return <SnapshotBadge response={response} approvedOnly={approvedOnly} withInfo={view === 'causes' || settings.mode === 'crew'} />;
}

/**
 * Everything one Downtime page needs: the filters, its settings, the page snapshot and — built once — the snapshot's
 * status badge for the page's first snapshot card (page 13 ruling 8).
 */
export function useDowntimeScreen(view: DowntimeView) {
  const env = useEventHubEnv();
  const { filters, change } = useDowntimeFilters();
  const [params] = useSearchParams();
  const [closing, setClosing] = useState<ProductionEventView | null>(null);
  const [coding, setCoding] = useState<ProductionEventView | null>(null);
  const causes = useCausesMode(filters.unitIds[0]);
  const settings = downtimePageSettings(view, view === 'causes' && causes.mode ? withAnalysis(params, causes.mode) : params);
  const bundle = useDowntimeBundle(pageBundleQuery(filters, view, settings.mode), env.timezone, settings.bundled);
  const snapshot = settings.bundled && bundle.data ? reportSnapshot(bundle.data, reportBase(filters)) : null;
  const status = statusOf(view, settings, bundle.data, filters.approvedOnly);
  return {
    env, filters, change, params, settings, bundle, snapshot, status, causes,
    modeText: modeTextOf(view, params, view === 'causes' ? causes.fallback : undefined),
    closing, setClosing, coding, setCoding,
  };
}
