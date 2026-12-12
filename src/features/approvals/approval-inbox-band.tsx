import { Button } from '@/features/ux-kit/controls/button';
import { HeadExitLink } from '@/features/month-close/head-exit-link';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { Toggle as BandSwitch } from '@/features/tasks/components/tasks-filter-bar';
import { PageBand } from '@/features/ux-kit/band';
import { APPROVAL_KINDS } from './approval-kinds';
import { workflowOptionLabel } from './model/inbox-words';
import type { InboxParams } from './use-inbox-params';

const DECIDABLE = 'Only what I can decide';
const OPTIONS: readonly string[] = ['', ...APPROVAL_KINDS.map(([value]) => value)];

interface Props {
  params: InboxParams;
  refreshing: boolean;
  onRefresh: () => void;
}

/**
 * The inbox band (page 41 rulings 2, 3, 20): the workflow select named by its options, the switch with its words and
 * Refresh, then "My work ↗" at the far end. Below 640 px it folds into one button reading what it is set to.
 */
export function ApprovalInboxBand({ params, refreshing, onRefresh }: Props) {
  const summary = [workflowOptionLabel(params.kind), params.decidable ? DECIDABLE : null].filter(Boolean).join(' · ');
  return (
    <PageBand label="Approvals scope" summary={summary} testId="approval-band" end={<HeadExitLink to="/my-queue" label="My work" />}>
      <BandSelect id="approval-kind" label="Workflow" value={params.kind} options={OPTIONS} labelOf={workflowOptionLabel} onChange={params.setKind} widthClass="sm:w-64" />
      <BandSwitch id="approval-decidable" label={DECIDABLE} checked={params.decidable} onChange={params.setDecidable} />
      <Button variant="outline" aria-busy={refreshing || undefined} onClick={onRefresh}>
        {refreshing ? 'Refreshing…' : 'Refresh'}
      </Button>
    </PageBand>
  );
}
