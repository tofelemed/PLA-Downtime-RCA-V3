import { useId } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { ApprovalAction, ApprovalItem } from '@/api/v2/types/approvals';
import { RequiredMarker } from '@/features/ux-kit/form-field';
import { needsReason } from './approval-command';

interface Props {
  item: ApprovalItem;
  action: ApprovalAction;
  reason: string;
  supersede: boolean;
  setReason: (value: string) => void;
  setSupersede: (value: boolean) => void;
  /** the record read of the stale guard: tells whether a plan version keeps the approval reason apart */
  record?: unknown;
}

const REASON_RESOURCES = ['production-plans', 'rules', 'actuals/adjustments', 'lot-dispositions', 'uncertainty-budgets', 'source-authority/versions', 'loss-accounting/versions', 'policy-versions'];
/** The plan page's words (page 34 Ask 34.1, D21): until the version keeps the approval reason apart, it replaces the change reason. */
const REPLACES_HINT = 'Replaces the change reason in the history.';

/** Whether the plan version read sends `approvalReason` (the server keeps the approver's reason in its own column). */
function keepsApprovalReason(record: unknown): boolean {
  if (!record || typeof record !== 'object') return false;
  const version = (record as Record<string, unknown>).version;
  return typeof version === 'object' && version !== null && 'approvalReason' in version;
}

/** The reason field's words: required, the plan's approval reason, or optional. */
function reasonLabel(item: ApprovalItem, action: ApprovalAction, required: boolean): string {
  if (required) return 'Reason';
  return item.resource === 'production-plans' && action === 'approve' ? 'Approval reason (optional)' : 'Reason (optional)';
}

/** The reason: required, the plan's approval reason (with the hint while it replaces the change reason), or optional. */
function ReasonField({ id, item, action, reason, setReason, record }: Pick<Props, 'item' | 'action' | 'reason' | 'setReason' | 'record'> & { id: string }) {
  const hintId = useId();
  const required = needsReason(action) || item.resource === 'rules';
  const planHint = item.resource === 'production-plans' && action === 'approve' && record !== undefined && !keepsApprovalReason(record);
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{reasonLabel(item, action, required)}{required && <RequiredMarker />}</Label>
      <Textarea id={id} maxLength={item.resource === 'rules' ? 500 : 2000} value={reason} onChange={(event) => setReason(event.target.value)} aria-describedby={planHint ? hintId : undefined} />
      {planHint && <p id={hintId} className="text-xs text-muted-foreground">{REPLACES_HINT}</p>}
    </div>
  );
}

/** The supersede choice and the reason (page 41 A9, page 42 ruling 11), at 40 px; the rules per workflow as before. */
export function ApprovalDecisionFields({ item, action, reason, supersede, setReason, setSupersede, record }: Props) {
  const prefix = `${item.kind}-${item.id}-${action}`;
  return (
    <>
      {item.supersede && action === 'approve' && (
        <div className="flex min-h-10 items-center gap-2">
          <Checkbox id={`${prefix}-supersede`} checked={supersede} onCheckedChange={(value) => setSupersede(value === true)} />
          <Label htmlFor={`${prefix}-supersede`}>Supersede the approved predecessor at this version’s effective start</Label>
        </div>
      )}
      {REASON_RESOURCES.includes(item.resource ?? '') && <ReasonField id={`${prefix}-reason`} item={item} action={action} reason={reason} setReason={setReason} record={record} />}
    </>
  );
}
