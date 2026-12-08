import { useState } from 'react';
import { useVersionTransition, type VersionResource } from '@/api/v2/queries/profile-commands';
import { approvalAccess } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { useToast } from '@/hooks/use-toast';
import { approvedToast, transitionToast } from './version-actions-model';

/** Who may do what on this version: writers edit drafts, approvers approve and retire (finance's own for valuation rates). */
export function useVersionRights(resource: VersionResource, authorId: string | null | undefined) {
  const capabilities = useCapabilities();
  // SME V1: valuation rates (margins, costs) are finance's; profiles and rates stay master data
  const finance = resource === 'valuation-rates';
  const canWrite = finance ? capabilities.canMaintainValuation : capabilities.canWriteProfiles;
  const canApprove = finance ? capabilities.canApproveValuation : capabilities.canApproveProfiles;
  const access = approvalAccess(canApprove, authorId, useCurrentUserId(), capabilities.isSuperAdmin);
  return { canWrite, canApprove, access };
}

/** The transition commands of one version, each with its own refusal (approve, retire) and the supersede choice. */
export function useVersionCommands(resource: VersionResource, id: string) {
  const transition = useVersionTransition();
  const approveFeedback = useSaveFeedback();
  const retireFeedback = useSaveFeedback();
  const [supersede, setSupersede] = useState(false);
  const { toast } = useToast();
  const run = (action: 'approve' | 'retire') => transition.submit({ resource, id, action, supersede });
  return {
    busy: transition.isPending,
    approveFeedback,
    retireFeedback,
    supersede: { checked: supersede, onChange: setSupersede },
    // one toast; a superseding profile version names the rates the server carried over (7.3a)
    approve: async () => {
      const saved = await approveFeedback.run(() => run('approve'), null);
      toast({ title: approvedToast(resource, saved) });
      return saved;
    },
    retire: () => retireFeedback.run(() => run('retire'), transitionToast(resource, 'retire')),
    clearRefusals: () => {
      approveFeedback.clearFailure();
      retireFeedback.clearFailure();
    },
  };
}

export type VersionCommands = ReturnType<typeof useVersionCommands>;
