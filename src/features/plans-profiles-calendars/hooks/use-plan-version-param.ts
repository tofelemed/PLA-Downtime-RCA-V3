import { useSearchParam } from './use-unit-param';

export interface PlanVersionParam {
  /** the version on screen: `?version=` when it is a whole number, else the plan's current version */
  shown: number;
  /** the plan's current (latest) version */
  current: number;
  setVersion: (version: number) => void;
}

type VersionedPlan = { currentVersion: number | null; version: { version: number } };

/** The shown version of `plan` for a `?version=` value: that whole number, else the current version. */
export function shownVersionOf(plan: VersionedPlan, value: string | null): number {
  const asked = Number(value);
  return value && Number.isInteger(asked) && asked > 0 ? asked : (plan.currentVersion ?? plan.version.version);
}

/** The version a plan page shows (page 34 Ask 34.3): `?version=<n>` in the URL, the current one without it. */
export function usePlanVersionParam(plan: VersionedPlan): PlanVersionParam {
  const [value, setValue] = useSearchParam('version');
  return { shown: shownVersionOf(plan, value), current: plan.currentVersion ?? plan.version.version, setVersion: (version) => setValue(String(version)) };
}
