import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ownerStatusFromParams, type OwnerStatus } from '../model/action-queue-filters';
import { MyRcaActionsBody } from './my-rca-actions-body';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * `/rca` for a member without analysis roles (an operator): the RCA actions they own, each linking its investigation
 * (read-only). Owners update progress and evidence on the action (Marun E2E owner rule). The status (`?status=open|done|all`,
 * default open) reaches their done actions too (Marun G2); the list is always their own, so it has no Owner column
 * (page 18 ruling 21). The header is the eyebrow and the title; the body is shared with My work (page 36 ruling 15).
 */
export function OwnerActionsScreen() {
  const [params, setParams] = useLatestSearchParams();
  const status = ownerStatusFromParams(params);
  const setStatus = (next: OwnerStatus) => setParams(next === 'open' ? {} : { status: next }, { replace: true });
  return (
    <div data-testid="rca-owner-actions">
      <Page width="wide">
        <PageHeader eyebrow="Asset reliability" title="My RCA actions" />
        <MyRcaActionsBody status={status} onStatus={setStatus} />
      </Page>
    </div>
  );
}
