import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import { StackedCell } from '@/features/ux-kit/data-table';
import { plural } from '@/features/ux-kit/format/plural';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { evidenceTypeText } from '../../model/absence-words';
import { RequestStatus } from './request-status';
import { TaskOverdueBadge } from './task-overdue-badge';

type ShortDay = (value: string | null) => string;

/** "Verified" or "Not verified": an item nobody checked (or whose check is unknown) is never "No" (Ask 4). */
const verifiedWord = (item: Pick<RcaEvidenceItem, 'verified'>) => (item.verified ? 'Verified' : 'Not verified');

export function VerifiedWord({ item }: { item: Pick<RcaEvidenceItem, 'verified'> }) {
  return <>{verifiedWord(item)}</>;
}

/** The request's due day in the short plant form, with the warning "Overdue" once that day has ended (D17). */
export function DueDay({ item, shortDay }: { item: RcaEvidenceItem; shortDay: ShortDay }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap">
      {shortDay(item.taskDueDate)}
      <TaskOverdueBadge item={item} />
    </span>
  );
}

/** A classification badge such as the 5P category: neutral, no glyph (ruling 10). */
export function ClassBadge({ value }: { value: string }) {
  return <StatusBadge tone="neutral">{value}</StatusBadge>;
}

export interface EvidenceStackedProps {
  item: RcaEvidenceItem;
  shortDay: ShortDay;
  userName: (id: string | null) => string;
}

/** One evidence row as stacked lines below 640 px (ruling 20): title; type · 5P; request · from; due · status; verified · files. */
export function EvidenceStacked({ item, shortDay, userName }: EvidenceStackedProps) {
  const request = item.task?.trim() ? [item.task, ...(item.taskAssigneeId ? [`from ${userName(item.taskAssigneeId)}`] : [])] : [];
  return (
    <StackedCell
      testId="evidence-stacked"
      lines={[
        { parts: [item.title], tone: 'strong' },
        { parts: [evidenceTypeText(item.type), ...(item.fiveP ? [item.fiveP] : [])], tone: 'muted' },
        { parts: request },
        { parts: item.taskDueDate ? [<DueDay key="due" item={item} shortDay={shortDay} />] : [], badge: <RequestStatus item={item} /> },
        { parts: [verifiedWord(item), plural(item.attachments.length, 'file', 'files')], tone: 'muted', keepWhole: true },
      ]}
    />
  );
}
