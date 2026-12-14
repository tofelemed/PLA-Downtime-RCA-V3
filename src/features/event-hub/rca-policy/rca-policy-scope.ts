import { RCA_TRIGGERS_PATH } from '@/features/master-data/components/master-data-sections';
import { VERSION_PARAM, VIEW_PARAM } from './rca-policy-views';

export const WHOLE_PLANT = 'Whole plant';
export const STEP_PARAM = 'step';

export interface PolicyScope {
  /** null = the whole plant */
  unitId: string | null;
  /** the scope in words ("Whole plant", the unit's name) */
  name: string;
}

/** The trigger page's address for a scope and view (`?unit=&view=&step=&version=`); In force has no view parameter. */
export function policyHref(unitId: string | null, extra: { view?: 'new' | 'history'; step?: string; version?: string } = {}): string {
  const params = new URLSearchParams();
  if (unitId) params.set('unit', unitId);
  if (extra.view) params.set(VIEW_PARAM, extra.view);
  if (extra.step) params.set(STEP_PARAM, extra.step);
  if (extra.version) params.set(VERSION_PARAM, extra.version);
  const query = params.toString();
  return query ? `${RCA_TRIGGERS_PATH}?${query}` : RCA_TRIGGERS_PATH;
}
