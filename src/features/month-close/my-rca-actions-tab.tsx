import { useNavigate } from 'react-router-dom';
import { MyRcaActionsBody } from '@/features/rca/actions/my-rca-actions-body';
import { ALL_MY_ACTIONS_PATH, ownerStatusFromParams, type OwnerStatus } from '@/features/rca/model/action-queue-filters';
import { HeadExitLink } from './head-exit-link';
import { myWorkHref, type MyWorkTab } from './my-work-tabs';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * "My work" → RCA actions (page 36 rulings 12, 13): the operator's own list (one shared body), its status kept in the
 * address as `?status=done | all` beside the tab (To do has no key), "All my RCA actions ↗" in the card's head.
 */
export function MyRcaActionsTab({ first }: { first: MyWorkTab }) {
  const [params] = useLatestSearchParams();
  const navigate = useNavigate();
  const status = ownerStatusFromParams(params);
  const onStatus = (next: OwnerStatus) => navigate(myWorkHref('rca-actions', first, next === 'open' ? {} : { status: next }), { replace: true });
  return <MyRcaActionsBody status={status} onStatus={onStatus} headLink={<HeadExitLink to={ALL_MY_ACTIONS_PATH} label="All my RCA actions" />} helpEyebrow="My work" />;
}
