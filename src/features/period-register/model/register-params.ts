import type { GridWorkflowState, RevisionSelector } from '@/api/v2/types/period-overview';
import { GRID_STATES, RESIDUAL_FILTERS, type ResidualFilter } from '@/features/plan-dashboard/model/period-grid-params';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';

/**
 * The register's filters in the URL, so a filtered register can be linked and a period page leads back to it:
 * `units` (comma list; the header unit fills it), `state` (workflow of the shown revision), `residual` (Unaccounted
 * filter), `view=approved` (approved revision only) and `plan` (the plan chip: that plan's unit and window).
 */
export interface RegisterParams {
  units: string[];
  workflow: GridWorkflowState | '';
  residual: ResidualFilter | '';
  view: RevisionSelector;
  planId: string;
}

export type RegisterParamKey = 'units' | 'state' | 'residual' | 'view' | 'plan';

const SAFE_ID = /^[A-Za-z0-9_-]+$/;
const isResidual = (value: string): value is ResidualFilter => Object.prototype.hasOwnProperty.call(RESIDUAL_FILTERS, value);

export function parseRegisterParams(search: URLSearchParams): RegisterParams {
  const state = search.get('state') ?? '';
  const residual = search.get('residual') ?? '';
  const plan = search.get('plan') ?? '';
  return {
    units: (search.get('units') ?? '').split(',').filter(Boolean).sort(),
    workflow: (GRID_STATES as readonly string[]).includes(state) ? (state as GridWorkflowState) : '',
    residual: isResidual(residual) ? residual : '',
    view: search.get('view') === 'approved' ? 'approved' : 'current',
    planId: SAFE_ID.test(plan) ? plan : '',
  };
}

/** One filter changed, the others kept; an empty value removes it. A unit choice drops the plan chip (a plan is one unit). */
export function withRegisterParam(search: URLSearchParams, key: RegisterParamKey, value: string): URLSearchParams {
  const next = new URLSearchParams(search);
  if (value) next.set(key, value);
  else next.delete(key);
  if (key === 'units') next.delete('plan');
  return next;
}

/**
 * The header unit's change (`useHeaderUnitSync`): the units it names, unless they are the units already listed — the
 * plant selection settling after the page opened is no change, so it never drops the plan chip.
 */
export function withHeaderUnits(search: URLSearchParams, unitIds: readonly string[]): URLSearchParams {
  const value = [...unitIds].sort().join(',');
  return value === (search.get('units') ?? '') ? search : withRegisterParam(search, 'units', value);
}

/** A register row's period page (its one address; part of D2: the default tab is Accounting), on the register's revision. */
export function registerRowHref(row: { planId?: string | null; periodId: string }, view: RevisionSelector): string {
  return `${periodPath(row.planId, row.periodId)}${view === 'approved' ? '?view=approved' : ''}`;
}
