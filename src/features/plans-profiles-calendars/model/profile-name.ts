import type { ProfileView } from '@/api/v2/types/profiles';
import type { PlanningRefs } from '../hooks/use-planning-refs';

/** "HDPE Extruder 1 × HDPE grade A": the profile as its page names it. */
export const profileName = (p: Pick<ProfileView, 'unitId' | 'productId'>, refs: Pick<PlanningRefs, 'unitName' | 'productName'>) =>
  `${refs.unitName(p.unitId)} × ${refs.productName(p.productId)}`;
