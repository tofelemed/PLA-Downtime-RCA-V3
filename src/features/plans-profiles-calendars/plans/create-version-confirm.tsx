import type { PlanVersionView, PlanView } from '@/api/v2/types/plans';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';

export interface CreateVersionConfirmProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: Pick<PlanView, 'name'>;
  version: Pick<PlanVersionView, 'version'>;
  pending: boolean;
  onConfirm: () => Promise<void>;
}

/**
 * The confirmation of "Create version" of an approved plan (QA P-3): the form's save opens it once the form is checked
 * (the change reason is required); the new draft version opens while the approved one stays in force.
 */
export function CreateVersionConfirm({ open, onOpenChange, plan, version, pending, onConfirm }: CreateVersionConfirmProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Create version ${version.version + 1} of ${plan.name}?`}
      description={`Version ${version.version} stays approved and in force until the new version is approved. The new version is saved as a draft.`}
      confirmLabel={pending ? 'Creating…' : 'Create version'}
      busy={pending}
      onConfirm={onConfirm}
    />
  );
}
