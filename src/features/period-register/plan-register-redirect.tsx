import { Navigate, useLocation, useParams } from 'react-router-dom';
import { planRegisterHref, REGISTER_PATH } from './model/register-links';

/**
 * `/plans/:planId` (the old period grid of one plan) opens the Period register filtered to that plan (owner P02 D1):
 * its workflow, Unaccounted and revision filters and the hash kept, so older links, bookmarks and notifications work.
 */
export function PlanRegisterRedirect() {
  const { planId = '' } = useParams();
  const { search, hash } = useLocation();
  return <Navigate to={planId ? planRegisterHref(planId, search, hash) : REGISTER_PATH} replace />;
}
