import { useId } from 'react';
import { useApproveStatusMapping, useRetireStatusMapping } from '@/api/v2/queries/status-mappings';
import type { SourceStatusMappingView } from '@/api/v2/types/status-mappings';
import { approvalAccess, SEPARATION_OF_DUTIES_HINT } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { ReasonConfirm } from '@/features/plan-dashboard/workflow/reason-confirm';
import { ApproveButton } from '@/features/ux-kit/approve-button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { ConsoleRefusal } from '../components/console-refusal';
import { sourceTitleOf } from './source-title';

type Version = Pick<SourceStatusMappingView, 'id' | 'version' | 'state' | 'createdBy' | 'sourceSystem'>;

/** Who may retire a draft: its author (a drafter), a source owner, or SuperAdmin (page 57 Ask 57.1 (a)). */
function useMayRetire(version: Version): boolean {
  const { canApproveStatusMappings, canWriteStatusMappings, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  if (version.state !== 'draft') return false;
  const author = Boolean(version.createdBy) && version.createdBy === userId;
  return isSuperAdmin || canApproveStatusMappings || (canWriteStatusMappings && author);
}

function RetireCommand({ version }: { version: Version }) {
  const retire = useRetireStatusMapping();
  return (
    <ReasonConfirm
      trigger="Retire…"
      triggerTestId="mapping-retire"
      title={`Retire version ${version.version} of ${sourceTitleOf(version.sourceSystem)}?`}
      description="It never applies. The version in force stays as it is. Your reason is kept with the version."
      confirmLabel="Retire version"
      destructive
      onConfirm={(reason) => retire.submit({ id: version.id, reason })}
    >
      <ConsoleRefusal error={retire.error} />
    </ReasonConfirm>
  );
}

/**
 * A draft's commands (page 57 rulings 9, 10): "Approve version n" by `approvalAccess` (the author sees it disabled with
 * the separation-of-duties reason beside it; a SuperAdmin author may approve), then "Retire…" for its author and the
 * source owners. Nothing for an approved or retired version.
 */
export function MappingVersionActions({ version }: { version: Version }) {
  const { canApproveStatusMappings, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const approve = useApproveStatusMapping();
  const mayRetire = useMayRetire(version);
  const reasonId = useId();
  if (version.state !== 'draft') return null;
  const access = approvalAccess(canApproveStatusMappings, version.createdBy, userId, isSuperAdmin);
  if (access === 'hidden' && !mayRetire) return null;
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <ApproveButton access={access} reasonId={reasonId} onClick={() => void approve.submit({ id: version.id }).catch(() => undefined)} disabled={approve.isPending} data-testid="mapping-approve">
          Approve version {version.version}
        </ApproveButton>
        <DisabledReason id={reasonId} reason={access === 'own' ? SEPARATION_OF_DUTIES_HINT : null} />
        {mayRetire && <RetireCommand version={version} />}
      </div>
      <ConsoleRefusal error={approve.error} />
    </div>
  );
}
