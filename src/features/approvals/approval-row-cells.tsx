import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import type { ApprovalAction, ApprovalItem } from '@/api/v2/types/approvals';
import { withReturnTo } from '@/features/ux-kit/page-layout/return-to';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { ApprovalDecisionDialog } from './approval-decision-dialog';
import { approvalHref } from './approval-links';
import { ChangeHeadline } from './changes/change-headline';
import { approvalTitleText, type TitleDates } from './model/approval-titles';
import { useWorkspaceLink } from './use-workspace-link';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

/** Decisions that keep the record (shown first); the others retire, reject or return it and stand apart. */
const POSITIVE: ReadonlySet<ApprovalAction> = new Set(['approve', 'activate']);
const stop = (event: MouseEvent) => event.stopPropagation();

/** The title as the link to the approval page, the inbox address handed over for the way back (rulings 9, 18). */
export function ApprovalTitleLink({ item, dates, returnTo }: { item: ApprovalItem; dates: TitleDates; returnTo: string }) {
  return (
    <Link className={cn(LINK_CLASS, 'font-medium')} to={withReturnTo(approvalHref(item), returnTo)} onClick={stop}>
      {approvalTitleText(item.title, dates)}
    </Link>
  );
}

/** What needs approval: the title link, then the record's one-line change. */
export function RecordCell({ item, dates, returnTo }: { item: ApprovalItem; dates: TitleDates; returnTo: string }) {
  return (
    <div className="max-w-md space-y-1">
      <ApprovalTitleLink item={item} dates={dates} returnTo={returnTo} />
      {item.headline && <ChangeHeadline field={item.headline} />}
    </div>
  );
}

/**
 * The record's own page, named by its destination with ↗ (ruling 11); none for a link to the approval page itself; the
 * unit's name as plain text when the reader may not open the unit page (P5 follow-up).
 */
export function WorkspaceLink({ item }: { item: ApprovalItem }) {
  const link = useWorkspaceLink(item);
  if (!link) return null;
  if (!link.href) return <span className="whitespace-nowrap text-sm">{link.label}</span>;
  return (
    <Link className="whitespace-nowrap text-sm font-medium text-primary hover:underline" to={link.href} onClick={stop}>
      {link.label}
      <ExitGlyph />
    </Link>
  );
}

/**
 * Decide (rulings 10, 11): the quick decisions the server opens, small and outlined (approve first, then apart retire,
 * reject or return), the record's own page, and why a decision is blocked. No click inside reaches the row.
 */
export function RowActions({ item }: { item: ApprovalItem }) {
  const open = item.actions.filter((action) => !action.disabledReason).map((action) => action.action);
  const positive = open.filter((action) => POSITIVE.has(action));
  const other = open.filter((action) => !POSITIVE.has(action));
  const blocked = item.decisionBlockedReason ?? item.actions.find((action) => action.disabledReason)?.disabledReason;
  return (
    <div className="space-y-1.5" onClick={stop} data-testid="approval-row-actions">
      <div className="flex flex-wrap items-center gap-2">
        {positive.map((action) => <ApprovalDecisionDialog key={action} item={item} action={action} showChanges />)}
        {other.length > 0 && <span className={positive.length > 0 ? 'ms-2 flex flex-wrap gap-2' : 'flex flex-wrap gap-2'}>{other.map((action) => <ApprovalDecisionDialog key={action} item={item} action={action} showChanges />)}</span>}
        <WorkspaceLink item={item} />
      </div>
      {blocked && <p className="text-xs text-muted-foreground">{blocked}</p>}
    </div>
  );
}
