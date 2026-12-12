import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { APPROVAL_KINDS } from './approval-kinds';
import { workflowOptionLabel } from './model/inbox-words';

const OPTIONS: readonly string[] = ['', ...APPROVAL_KINDS.map(([value]) => value)];

/** The inbox's one filter, beside the page title (owner P01): the workflow, named by its options, "All approvals" first. */
export function ApprovalWorkflowSelect({ value, onChange }: { value: string; onChange: (kind: string) => void }) {
  return <BandSelect id="approval-kind" label="Workflow" value={value} options={OPTIONS} labelOf={workflowOptionLabel} onChange={onChange} widthClass="w-56" />;
}
