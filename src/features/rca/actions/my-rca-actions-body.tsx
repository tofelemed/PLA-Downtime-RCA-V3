import type { ReactNode } from 'react';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { Section } from '@/features/ux-kit/page-layout';
import { OWNER_STATUS_LABELS, OWNER_STATUSES, type OwnerStatus } from '../model/action-queue-filters';
import { myActionsHelp } from '../model/list-help';
import { MyRcaActionsList } from './my-rca-actions-list';

export interface MyRcaActionsBodyProps {
  status: OwnerStatus;
  /** the caller keeps the status in its address (`?status=`) */
  onStatus: (next: OwnerStatus) => void;
  /** opt-in: a link in the card's head before the help (My work's "All my RCA actions ↗") */
  headLink?: ReactNode;
  /** opt-in: the help's eyebrow, the page the list sits on (default the operator's page) */
  helpEyebrow?: string;
}

/**
 * The reader's own RCA actions, one body for the operator's `/rca` (page 18 ruling 21) and My work's RCA actions tab
 * (page 36 ruling 15): the band with the status (folded into one summary below 640 px), then one titleless card with the
 * list, 20 per page, without an Owner column (every row is the reader's own).
 */
export function MyRcaActionsBody({ status, onStatus, headLink, helpEyebrow }: MyRcaActionsBodyProps) {
  return (
    <>
      <PageBand label="Action filters" summary={OWNER_STATUS_LABELS[status]}>
        <BandSelect id="owner-action-status" label="Status" value={status} options={OWNER_STATUSES} labelOf={(value) => OWNER_STATUS_LABELS[value]} onChange={onStatus} widthClass="sm:w-56" />
      </PageBand>
      <Section framed titleHidden title="My RCA actions" actions={headLink} help={myActionsHelp({ eyebrow: helpEyebrow })}>
        <MyRcaActionsList mine status={status} limit={20} showAllLink={false} showOwner={false} />
      </Section>
    </>
  );
}
