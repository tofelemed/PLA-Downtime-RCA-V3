import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePlan } from '@/api/v2/queries/period-overview';
import type { PlanView } from '@/api/v2/types/plans';
import { useHeaderUnitSync } from '@/features/pla-analytics/hooks/use-header-unit-sync';
import { headerWindowBounds } from '@/features/pla-analytics/reports/report-window';
import { useGlobalWindow, usePlantMonthClock, windowSignature, type GlobalWindow, type PlantMonthClock } from '@/features/ux-kit/global-window';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { parseRegisterParams, withHeaderUnits, withRegisterParam, type RegisterParamKey, type RegisterParams } from './model/register-params';

/** What the register lists and states: units, window and filters (null window while the plan chip's plan loads). */
export interface RegisterScope {
  params: RegisterParams;
  unitIds: string[];
  window: { from: string; to: string } | null;
  /** the plan of the plan chip, once loaded; its unit and validity window replace the header's */
  plan: PlanView | null;
  /** the plan chip's plan could not be read (deleted, no access): the header window applies */
  planFailed: boolean;
  onParam: (key: RegisterParamKey, value: string) => void;
  /** the register's address query, handed to the period page for the way back */
  search: string;
}

/** The header window's bounds: its custom range, else the preset ending `openedAt` (the PLA pages' own rule: month presets whole plant months). */
function headerBounds(header: GlobalWindow, openedAt: number, clock: PlantMonthClock | null): { from: string; to: string } {
  if (header.custom) return { from: header.custom.from, to: header.custom.to };
  return headerWindowBounds(header, openedAt, { clock });
}

/** A header window change (preset or custom range) drops the plan chip: the reader asked for the header's dates. */
function useHeaderChangeDropsPlan(signature: string, drop: () => void) {
  const previous = useRef(signature);
  useEffect(() => {
    if (previous.current === signature) return;
    previous.current = signature;
    drop();
  }, [signature, drop]);
}

type Bounds = { from: string; to: string };
type PlanRead = { data?: PlanView; isError: boolean };

/** The units and window the plan chip asks for: the plan's once loaded, none while it loads, the header's if it failed. */
function planScope(planId: string, plan: PlanRead, header: { units: string[]; window: Bounds }) {
  const chosen = planId && plan.data ? plan.data : null;
  if (chosen) return { plan: chosen, unitIds: [chosen.version.unitId], window: { from: chosen.version.validFrom, to: chosen.version.validTo } };
  const waiting = Boolean(planId) && !plan.isError;
  return { plan: null, unitIds: header.units, window: waiting ? null : header.window };
}

/**
 * The register's scope (owner P02 D1): the header window (or its Custom range) and the units in the URL, which follow
 * the header unit live; the plan chip (`?plan=`, from `/plans/:planId`) replaces both with the plan's unit and validity
 * window until it is removed or the header changes. Nothing here writes to the server.
 */
export function useRegisterScope(): RegisterScope {
  const [search, setSearch] = useLatestSearchParams();
  const [openedAt] = useState(() => Date.now());
  const { key, offset, custom } = useGlobalWindow();
  const params = parseRegisterParams(search);
  const plan = usePlan(params.planId || null);
  const onParam = useCallback((name: RegisterParamKey, value: string) => setSearch((current) => withRegisterParam(current, name, value), { replace: true }), [setSearch]);
  const onUnits = useCallback((unitIds: string[]) => setSearch((current) => withHeaderUnits(current, unitIds), { replace: true }), [setSearch]);
  const dropPlan = useCallback(() => setSearch((current) => (current.has('plan') ? withRegisterParam(current, 'plan', '') : current), { replace: true }), [setSearch]);
  useHeaderUnitSync(params.units.length > 0 || Boolean(params.planId), onUnits);
  useHeaderChangeDropsPlan(windowSignature({ key, offset, custom }), dropPlan);
  const clock = usePlantMonthClock();
  const headerWindow = useMemo(() => headerBounds({ key, offset, custom }, openedAt, clock), [key, offset, custom, openedAt, clock]);
  const query = search.toString();
  return {
    params,
    ...planScope(params.planId, plan, { units: params.units, window: headerWindow }),
    planFailed: Boolean(params.planId) && plan.isError,
    onParam,
    search: query ? `?${query}` : '',
  };
}
