import type { MouseEvent } from 'react';
import type { ApprovalAction, ApprovalItem } from '@/api/v2/types/approvals';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ApprovalDecisionDialog } from './approval-decision-dialog';
import { ChangeHeadline } from './changes/change-headline';
import { approvalTitleText, type TitleDates } from './model/approval-titles';
import { hasRowActions } from './model/row-actions';

/** Decisions that keep the record (shown first); the others retire, reject or return it. */
const POSITIVE: ReadonlySet<ApprovalAction> = new Set(['approve', 'activate']);
const stop = (event: MouseEvent) => event.stopPropagation();

/** The record: its title as plain text (the whole row opens the approval page), then its one-line change. */
export function RecordCell({ item, dates }: { item: ApprovalItem; dates: TitleDates }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <p data-testid="approval-title">{approvalTitleText(item.title, dates, item.kind)}</p>
      {item.headline && <ChangeHeadline field={item.headline} />}
    </div>
  );
}

/**
 * The quick decisions the server opens, small and outlined at one width (approve first, then retire, reject or
 * return), and why a decision is blocked as a "!" with its one line. No click inside reaches the row.
 */
export function RowActions({ item }: { item: ApprovalItem }) {
  if (!hasRowActions(item)) return null;
  const open = item.actions.filter((action) => !action.disabledReason).map((action) => action.action);
  const ordered = [...open.filter((action) => POSITIVE.has(action)), ...open.filter((action) => !POSITIVE.has(action))];
  const blocked = item.decisionBlockedReason ?? item.actions.find((action) => action.disabledReason)?.disabledReason;
  if (ordered.length === 0 && !blocked) return null;
  // the wrapper only stops a click (also one from the dialog's portal) from opening the row
  return (
    <div className="flex flex-wrap items-center gap-1.5" onClick={stop} data-testid="approval-row-actions">
      {ordered.map((action) => <ApprovalDecisionDialog key={action} item={item} action={action} showChanges />)}
      {blocked && <WarnGlyph text={blocked} testId="approval-row-blocked" />}
    </div>
  );
}
