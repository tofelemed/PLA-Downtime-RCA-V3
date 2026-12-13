import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { StatusIcon } from '@/lib/icons';

/** The row's revision as one badge: tone, glyph and word. */
export function RevisionBadge({ state }: { state: LossStatementRowView['revisionState'] }) {
  if (state === 'approved') return <StatusBadge tone="success" icon={StatusIcon.success}>Approved</StatusBadge>;
  if (state === 'provisional') return <StatusBadge tone="warning" icon={StatusIcon.pending}>Provisional</StatusBadge>;
  return <StatusBadge tone="neutral">Not in selection</StatusBadge>;
}
