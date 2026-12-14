import { presetBounds, WINDOW_PRESETS, type CustomWindow, type PlantMonthClock, type WindowPresetKey } from '@/features/ux-kit/global-window';
import { CHOSEN_DATES, parseScope, type AnalyticsScope } from './analytics-scope';
import type { TrendGroup } from '@/api/v2/types/pla-analytics';

/** The dashboard's windows are the header's (owner P01 D2): one preset list for the app. */
export const DASHBOARD_PRESETS = WINDOW_PRESETS;
export type DashboardPresetKey = WindowPresetKey;
const DEFAULT_KEY: DashboardPresetKey = '30d';

/** The hierarchy node the dashboard is scoped to: a unit, an asset, or neither (the whole plant). */
export interface DashboardNode {
  unitId?: string;
  assetId?: string;
}

export const presetKeyOf = (value: string | null): DashboardPresetKey =>
  DASHBOARD_PRESETS.find((preset) => preset.key === value)?.key ?? DEFAULT_KEY;

/** The preset whose label the scope carries (links resolve the rolling key from it). */
export const presetOfLabel = (windowLabel: string) => DASHBOARD_PRESETS.find((preset) => preset.label === windowLabel);

const STEPS: Readonly<Record<DashboardPresetKey, TrendGroup>> = { '24h': 'shift', '7d': 'day', '30d': 'day', '3m': 'week', '6m': 'month', '1y': 'month' };

/** The chart step of a period: shifts for a day, days up to a month, weeks for a quarter, months beyond. */
export const stepOf = (key: DashboardPresetKey): TrendGroup => STEPS[key];

const HOUR_MS = 3_600_000;
/** The longest span of each step, in hours, for a picked range (the presets' steps: 1 day, 31 days, a quarter). */
const SPAN_STEPS: ReadonlyArray<readonly [number, TrendGroup]> = [[24, 'shift'], [24 * 31, 'day'], [24 * 92, 'week']];

/** The chart step of a picked range, by its length, as the presets step theirs. */
export function stepOfSpan(from: string, to: string): TrendGroup {
  const hours = (Date.parse(to) - Date.parse(from)) / HOUR_MS;
  return SPAN_STEPS.find(([longest]) => hours <= longest)?.[1] ?? 'month';
}

/**
 * The dashboard scope: the units under the selected hierarchy node (all units in the caller's scope when none)
 * over a preset (`?window=`, default 30 days) that ends now, with minute-stable bounds so the tiles share one cached
 * snapshot; the month presets are whole plant months of `clock` (shared `presetBounds`, owner 14 Dec 2026). It shows
 * approved revisions only (owner, 24 Oct 2026), so no figure is a draft.
 */
export function dashboardScope(key: DashboardPresetKey, node: DashboardNode, now: number = Date.now(), clock?: PlantMonthClock | null): AnalyticsScope {
  const preset = DASHBOARD_PRESETS.find((entry) => entry.key === key) ?? DASHBOARD_PRESETS[1];
  return {
    ...parseScope(new URLSearchParams(), now),
    ...presetBounds({ key: preset.key, offset: 0 }, now, clock),
    windowLabel: preset.label,
    approvedOnly: true,
    unitIds: node.unitId ? [node.unitId] : [],
    trendBy: stepOf(preset.key),
  };
}

/** The dashboard scope over the production days picked in the header's "Custom range" (owner 13 Dec 2026, round 3). */
export function customDashboardScope(custom: CustomWindow, node: DashboardNode): AnalyticsScope {
  return {
    ...parseScope(new URLSearchParams(), Date.parse(custom.to)),
    from: custom.from,
    to: custom.to,
    windowLabel: CHOSEN_DATES,
    approvedOnly: true,
    unitIds: node.unitId ? [node.unitId] : [],
    trendBy: stepOfSpan(custom.from, custom.to),
  };
}
