import { useSearchParams } from 'react-router-dom';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { OWNER_STATUS_LABELS, OWNER_STATUSES, ownerStatusFromParams, type OwnerStatus } from '../model/action-queue-filters';
import { myActionsHelp } from '../model/list-help';
import { MyRcaActionsList } from './my-rca-actions-list';

/**
 * `/rca` for a member without analysis roles (an operator): the RCA actions they own, each linking its investigation
 * (read-only). Owners update progress and evidence on the action (Marun E2E owner rule). The status (`?status=open|done|all`,
 * default open) reaches their done actions too (Marun G2); the list is always their own, so it has no Owner column
 * (page 18 ruling 21). The header is the eyebrow and the title; the description is in the card's help.
 */
export function OwnerActionsScreen() {
  const [params, setParams] = useSearchParams();
  const status = ownerStatusFromParams(params);
  const setStatus = (next: OwnerStatus) => setParams(next === 'open' ? {} : { status: next }, { replace: true });
  return (
    <div data-testid="rca-owner-actions">
      <Page width="wide">
        <PageHeader eyebrow="Asset reliability" title="My RCA actions" />
        <PageBand label="Action filters" summary={OWNER_STATUS_LABELS[status]}>
          <BandSelect id="owner-action-status" label="Status" value={status} options={OWNER_STATUSES} labelOf={(value) => OWNER_STATUS_LABELS[value]} onChange={setStatus} widthClass="sm:w-56" />
        </PageBand>
        <Section framed titleHidden title="My RCA actions" help={myActionsHelp()}>
          <MyRcaActionsList mine status={status} limit={20} showAllLink={false} showOwner={false} />
        </Section>
      </Page>
    </div>
  );
}
