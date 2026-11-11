import { StatusIcon } from '@/lib/icons';
import { StatusBadge } from '../status-badge';
import { useReportLook } from './use-report-look';

/**
 * The "Provisional" marker of a card, row or figure the server marks provisional: a warning status badge with its
 * glyph and the word (owner rule, 11 Nov 2026; provisional is a pending state, skill §4). Shown only on the Reports
 * and PLA pages with drafts included; with "Approved only" and on other pages it renders nothing.
 */
export function ProvisionalMark({ when }: { when: boolean | undefined }) {
  const look = useReportLook();
  if (!look?.provisional || !when) return null;
  return (
    <StatusBadge tone="warning" icon={StatusIcon.pending} className="ml-1.5 whitespace-nowrap px-1.5 py-0 align-middle text-xs font-medium" data-testid="provisional-mark">
      Provisional
    </StatusBadge>
  );
}
