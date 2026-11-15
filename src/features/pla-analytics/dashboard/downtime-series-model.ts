import type { DowntimeGroupView } from '@/api/v2/types/reports';
import type { TrendGroup } from '@/api/v2/types/pla-analytics';
import { viewToken, viewOf, type DowntimeBundleData } from '@/features/downtime-analysis/model/bundle-views';
import type { ScheduleClass } from '@/features/downtime-analysis/model/downtime-filters';
import type { CalendarDisplayOptions } from '@/lib/dates';
import { axisSlots } from '../model/time-axis';

export const TREND_CLASSES: readonly ScheduleClass[] = ['planned', 'unplanned', 'external', 'unknown'];
export const PARETO_SIZE = 5;

/** One step of the trend: the server's duration of each schedule class and stop count, joined by the step's key (placed, never added). */
export interface DowntimeStep {
  key: string;
  /** the plant short date (tooltip); `tick` is the axis text */
  label: string;
  tick?: string;
  /** a step between two server steps with no data of its own: an empty slot on the time axis */
  gap?: boolean;
  durations: Partial<Record<ScheduleClass, string>>;
  stops: string | null;
}

const stopsView = (trendBy: TrendGroup) => viewToken(trendBy, 'frequency');
const classView = (trendBy: TrendGroup, scheduleClass: ScheduleClass) => viewToken(trendBy, 'duration', scheduleClass);
export const paretoView = () => viewToken('reason', 'duration', 'unplanned');
export const assetDurationView = () => viewToken('asset', 'duration');
export const assetStopsView = () => viewToken('asset', 'frequency');

/** The breakdowns of the one bundle request; the asset views only when an asset is selected. */
export function seriesViews(trendBy: TrendGroup, assetSelected: boolean): string[] {
  const views = [...TREND_CLASSES.map((scheduleClass) => classView(trendBy, scheduleClass)), stopsView(trendBy), paretoView()];
  return assetSelected ? [...views, assetDurationView(), assetStopsView()] : views;
}

/**
 * The trend steps in chronological order of their server keys, with an empty step for each day (week, month) missing
 * between two of them, so the axis is a time scale and the Stops line breaks over the empty days (UI review 39.5).
 * Labels are the plant's short date.
 */
export function downtimeSteps(data: DowntimeBundleData | undefined, trendBy: TrendGroup, pref: CalendarDisplayOptions): DowntimeStep[] {
  const steps = new Map<string, DowntimeStep>();
  const step = (key: string) => {
    const existing = steps.get(key) ?? { key, label: key, durations: {}, stops: null };
    steps.set(key, existing);
    return existing;
  };
  for (const scheduleClass of TREND_CLASSES) {
    for (const group of viewOf(data, classView(trendBy, scheduleClass))?.groups ?? []) {
      if (group.key !== null) step(group.key).durations[scheduleClass] = group.value;
    }
  }
  for (const group of viewOf(data, stopsView(trendBy))?.groups ?? []) {
    if (group.key !== null) step(group.key).stops = group.value;
  }
  const keys = [...steps.keys()].sort((a, b) => a.localeCompare(b));
  return axisSlots(keys, trendBy, pref).map(({ key, label, tick, gap }) => ({ ...(steps.get(key ?? '') ?? { key: key ?? '', durations: {}, stops: null }), label, tick, gap }));
}

/** The server's top unplanned reasons, largest first. */
export function paretoGroups(data: DowntimeBundleData | undefined): DowntimeGroupView[] {
  return (viewOf(data, paretoView())?.groups ?? []).slice(0, PARETO_SIZE);
}

export interface AssetFigures {
  duration: DowntimeGroupView | undefined;
  stops: DowntimeGroupView | undefined;
}

/** The selected asset's own rows of the per-asset breakdowns (selection by key). */
export function assetFigures(data: DowntimeBundleData | undefined, assetId: string): AssetFigures {
  const row = (token: string) => viewOf(data, token)?.groups.find((group) => group.key === assetId);
  return { duration: row(assetDurationView()), stops: row(assetStopsView()) };
}

/** True when a server decimal string is not zero (a comparison, not arithmetic). */
export const isNonZero = (value: string | null | undefined): boolean => value !== null && value !== undefined && /[1-9]/.test(value);

/** The schedule classes the legend lists: planned and unplanned always, external and unknown only when some step has a value. */
export function shownClasses(steps: readonly DowntimeStep[]): ScheduleClass[] {
  return TREND_CLASSES.filter((scheduleClass) => scheduleClass === 'planned' || scheduleClass === 'unplanned' || steps.some((step) => isNonZero(step.durations[scheduleClass])));
}
