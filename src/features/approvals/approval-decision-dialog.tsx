import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { refreshApprovalInbox } from '@/api/v2/queries/approval-inbox-cache';
import { useApprovalDecision } from '@/api/v2/queries/approvals';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { ApprovalAction, ApprovalItem } from '@/api/v2/types/approvals';
import { Button } from '@/features/ux-kit/controls/button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { ACTION_LABELS, needsReason } from './approval-command';
import { ApprovalDecisionFields } from './approval-decision-fields';
import { ApprovalChangesPanel } from './changes/approval-changes-panel';
import { approvalRecordLine, approvalTitleText } from './model/approval-titles';
import { useApprovalDates } from './use-approval-dates';
import { APPROVAL_ITEM_KEY } from './use-approval-item';
import { approvalRecordChanged, useApprovalRecord } from './use-approval-record';
import { useWorkspaceLink } from './use-workspace-link';

interface Props {
  item: ApprovalItem;
  action: ApprovalAction;
  /** after the server confirmed the decision (the approval page returns to the inbox) */
  onDecided?: (action: ApprovalAction) => void;
  /** opened from a list row: a small outline trigger at the row's height, and the record line and What changes in the dialog */
  showChanges?: boolean;
}

type RecordRead = ReturnType<typeof useApprovalRecord>;
const DESTRUCTIVE: readonly ApprovalAction[] = ['retire', 'reject', 'return'];
/** The one dialog sentence kept: retiring cannot be undone. */
const RETIRE_NOTE = 'Retiring removes this draft from future use and keeps its history. It cannot be undone.';

/** Why Confirm is disabled (shared rule: a disabled button says why, beside it); null when it is not. */
function blockedReason(input: { label: string; reasonRequired: boolean; reason: string; changed: boolean; record: RecordRead }): string | null {
  if (input.changed) return 'Refresh the record first.';
  if (input.record.supported && input.record.isError) return 'Read the record again first.';
  if (input.record.supported && !input.record.isSuccess) return 'Reading the record…';
  if (input.reasonRequired && !input.reason.trim()) return `Enter a reason to ${input.label.toLowerCase()}.`;
  return null;
}

/**
 * The trigger: in a list row small and outlined at the row's width; on the approval page full height, Approve (or
 * Approve & activate) the primary and every other decision outlined.
 */
function triggerLook(action: ApprovalAction, inRow: boolean) {
  const variant = !inRow && (action === 'approve' || action === 'activate') ? 'default' : 'outline';
  return { size: inRow ? 'sm' : 'default', className: inRow ? 'min-w-[4.5rem]' : 'min-w-[6rem]', variant, 'data-variant': variant } as const;
}

/** Refresh: the item read, the inbox pages and the record read, so the stale guard can clear. */
function useRefresh(item: ApprovalItem, record: RecordRead) {
  const client = useQueryClient();
  const tenantId = useV2TenantId();
  return () => {
    if (tenantId) {
      void refreshApprovalInbox(client, tenantId);
      void client.invalidateQueries({ queryKey: ['v2', tenantId, APPROVAL_ITEM_KEY, item.kind, item.id] });
    }
    void record.refetch();
  };
}

/**
 * From a list row: the record's line and What changes (on the approval page both are on the page already). Always:
 * the stale guard with Refresh.
 */
function RecordFacts({ item, record, showChanges, changed }: { item: ApprovalItem; record: RecordRead; showChanges: boolean; changed: boolean }) {
  const refresh = useRefresh(item, record);
  const line = [item.kindLabel, item.unitName ?? 'Plant-wide', approvalRecordLine(item)].filter(Boolean).join(' · ');
  return (
    <>
      {showChanges && <p className="break-words text-sm text-muted-foreground" data-testid="approval-dialog-line">{line}</p>}
      {showChanges && <ApprovalChangesPanel item={item} />}
      {record.isError && <FriendlyErrorAlert error={record.error} title="The record could not be checked" onRetry={() => void record.refetch()} />}
      {changed && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          <span>{`This record changed since ${showChanges ? 'the list loaded' : 'you opened it'}. Refresh before deciding.`}</span>
          <Button type="button" size="sm" variant="outline" onClick={refresh}>Refresh</Button>
        </div>
      )}
    </>
  );
}

/** A refused decision: the server's reason, and the record's own page, where what it asks for is done. */
function DecisionRefused({ item, error }: { item: ApprovalItem; error: unknown }) {
  const workspace = useWorkspaceLink(item);
  return (
    <div className="space-y-2">
      <FriendlyErrorAlert error={error} title="Decision could not be saved" />
      {workspace?.href && (
        <Button variant="outline" size="sm" asChild>
          <Link to={workspace.href} data-testid="approval-refused-record">
            {workspace.label}
            <ExitGlyph />
          </Link>
        </Button>
      )}
    </div>
  );
}

/**
 * A decision after a confirmation: from a list row the record's line and What changes (on the approval page the record
 * is above), the stale guard, the supersede choice and the reason, and why Confirm waits. On the approval page Approve
 * is the primary button; everything else is outlined. Command, body, idempotency key and refusal are unchanged.
 */
export function ApprovalDecisionDialog({ item, action, onDecided, showChanges = false }: Props) {
  const [open, setOpen] = useState(false);
  const record = useApprovalRecord(item, open);
  const [reason, setReason] = useState('');
  const [supersede, setSupersede] = useState(false);
  const command = useApprovalDecision();
  const { titleDates } = useApprovalDates();
  const changed = approvalRecordChanged(item, record.data);
  const label = ACTION_LABELS[action];
  const reasonRequired = needsReason(action) || item.resource === 'rules';
  const disabled = blockedReason({ label, reasonRequired, reason, changed, record });
  return (
    <ConfirmDialog size="md" title={`${label}: ${approvalTitleText(item.title, titleDates, item.kind)}`} confirmLabel={label} destructive={DESTRUCTIVE.includes(action)}
      trigger={<Button {...triggerLook(action, showChanges)}>{label}</Button>}
      description={action === 'retire' ? RETIRE_NOTE : undefined}
      busy={command.isPending} confirmDisabled={disabled !== null} confirmDisabledReason={disabled ?? undefined}
      onOpenChange={(next) => { setOpen(next); if (next) { command.reset(); setReason(''); setSupersede(false); } }}
      onConfirm={() => command.submit({ item, action, reason, supersede }).then(() => onDecided?.(action))}>
      <div className="space-y-3">
        <RecordFacts item={item} record={record} showChanges={showChanges} changed={changed} />
        <ApprovalDecisionFields item={item} action={action} reason={reason} supersede={supersede} setReason={setReason} setSupersede={setSupersede} record={record.data} />
        {command.isError && <DecisionRefused item={item} error={command.error} />}
      </div>
    </ConfirmDialog>
  );
}
