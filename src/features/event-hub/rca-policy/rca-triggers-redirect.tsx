import { Navigate, useLocation } from 'react-router-dom';
import { RCA_TRIGGERS_PATH } from '@/features/master-data/components/master-data-sections';

/** `/events/rca-triggers` → Configuration › RCA library › RCA triggers (owner 13 Dec 2026), keeping the scope and view. */
export function RcaTriggersRedirect() {
  const { search, hash } = useLocation();
  return <Navigate replace to={{ pathname: RCA_TRIGGERS_PATH, search, hash }} />;
}
