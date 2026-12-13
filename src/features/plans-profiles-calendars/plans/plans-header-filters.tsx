import { usePlanningRefs } from '../hooks/use-planning-refs';
import { PlansBand } from './plans-band';

/** The plans list's filters in the page header, top right (owner 13 Dec 2026: a short filter set sits beside the title). */
export function PlansHeaderFilters() {
  const refs = usePlanningRefs();
  return <PlansBand refs={refs} />;
}
