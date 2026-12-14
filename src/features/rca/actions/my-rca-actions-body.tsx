import type { ReactNode } from 'react';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { Section } from '@/features/ux-kit/page-layout';
import { OWNER_STATUS_LABELS, OWNER_STATUSES, type OwnerStatus } from '../model/action-queue-filters';
import { MyRcaActionsList } from './my-rca-actions-list';

export interface MyRcaActionsBodyProps {
  status: OwnerStatus;
  /** the caller keeps the status in its address (`?status=`) */
  onStatus: (next: OwnerStatus) => void;
  /** opt-in: a link in the card's head after the status (My work's "All my RCA actions ↗") */
  headLink?: ReactNode;
}

/**
 * The reader's own RCA actions, one body for the operator's `/rca` (page 18 ruling 21) and My work's RCA actions tab
 * (page 36 ruling 15): one titleless card, the status filter in its head (owner 13 Dec 2026: a short filter set sits in
 * the head, no band, no help), with the list, 20 per page, without an Owner column (every row is the reader's own).
 */
export function MyRcaActionsBody({ status, onStatus, headLink }: MyRcaActionsBodyProps) {
  const statusSelect = (
    <BandSelect id="owner-action-status" label="Status" value={status} options={OWNER_STATUSES} labelOf={(value) => OWNER_STATUS_LABELS[value]} onChange={onStatus} />
  );
  return (
    <Section framed titleHidden title="My RCA actions" filters={statusSelect} actions={headLink}>
      <MyRcaActionsList mine status={status} limit={20} showAllLink={false} showOwner={false} />
    </Section>
  );
}
