import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { requestStatusText } from '../../model/absence-words';
import { requestStatusTone } from '../../model/rca-labels';

/**
 * An evidence request's status (page 19 ruling 19): a status badge with its glyph (Pending warning, Done success), or
 * the muted "No request" when nothing was asked (Ask 4: never "Pending" without a request).
 */
export function RequestStatus({ item }: { item: Pick<RcaEvidenceItem, 'task' | 'taskStatus'> }) {
  if (!item.task?.trim()) return <span className="text-muted-foreground">{requestStatusText(item)}</span>;
  const tone = requestStatusTone(item);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {requestStatusText(item)}
    </StatusBadge>
  );
}
