import type { ApprovalState, PlanView } from '@/api/v2/types/plans';
import { labelOf, VERSION_STATE_LABELS } from '@/features/ux-kit/labels';
import type { PlanListFilters } from '../hooks/use-plan-reads';

/**
 * The version states the list filters on (page 33 ruling 12): the filter reads each plan's latest version, which is
 * never superseded (approving a version supersedes an earlier one), so "Superseded" is not offered.
 */
export const PLAN_STATE_OPTIONS: readonly ApprovalState[] = ['draft', 'submitted', 'approved'];

export const ALL_UNITS = 'All units';
export const ALL_VERSION_STATES = 'All version states';

/** The list's filters as the URL holds them (`unitId`, `state`). */
export interface PlanListValues {
  unitId: string;
  state: string;
}

const isListedState = (value: string): value is ApprovalState => (PLAN_STATE_OPTIONS as readonly string[]).includes(value);

/** The list request's filters; a state the list cannot match (an old link's "superseded") is dropped. */
export function planListQuery(values: PlanListValues): PlanListFilters {
  return { unitId: values.unitId, state: isListedState(values.state) ? values.state : '' };
}

/** A state option's words; the empty value reads "All version states" (ruling 3). */
export function planStateLabel(state: string): string {
  return state ? labelOf(VERSION_STATE_LABELS, state) : ALL_VERSION_STATES;
}

/** What the phone band's button reads: "All units · All version states", or the chosen names (ruling 2). */
export function bandSummary(values: PlanListValues, unitName: string | null): string {
  const query = planListQuery(values);
  const unit = query.unitId ? (unitName ?? 'Unknown unit') : ALL_UNITS;
  return `${unit} · ${planStateLabel(query.state)}`;
}

/** Whether a filter is set, so the empty list names the filters rather than the plant (ruling 11). */
export function isFiltered(values: PlanListValues): boolean {
  const query = planListQuery(values);
  return Boolean(query.unitId || query.state);
}

/** The number of the plan's latest version. */
export const latestVersionOf = (plan: Pick<PlanView, 'currentVersion' | 'version'>): number => plan.currentVersion ?? plan.version.version;

/** "Version 1 in force" when the plan's approved version is not its latest one (Ask 33.2); null otherwise. */
export function inForceText(plan: Pick<PlanView, 'currentVersion' | 'version' | 'inForceVersion'>): string | null {
  const inForce = plan.inForceVersion;
  return typeof inForce === 'number' && inForce !== latestVersionOf(plan) ? `Version ${inForce} in force` : null;
}
