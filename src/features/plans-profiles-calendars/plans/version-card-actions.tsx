import { useId } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import type { PlanVersionView } from '@/api/v2/types/plans';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { withReturnTo } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { ActionIcon } from '@/lib/icons';
import { SUBMITTED_EDIT_REASON } from '../model/plan-version-facts';

/** This page with the shown version in the address, so the form's Cancel returns to it (page 35 ruling 14). */
function useVersionBack(shown: number): string {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  params.set('version', String(shown));
  return `${pathname}?${params.toString()}`;
}

/** "Edit draft" on a draft; disabled with its reason on a submitted version (ruling 11). */
function EditDraft({ version, back }: { version: PlanVersionView; back: string }) {
  const reasonId = useId();
  if (version.approvalState === 'submitted') {
    return (
      <>
        <Button size="sm" variant="secondary" disabled aria-describedby={reasonId} data-testid="plan-edit">
          <ActionIcon.edit className="h-4 w-4" aria-hidden="true" />
          Edit draft
        </Button>
        <DisabledReason id={reasonId} reason={SUBMITTED_EDIT_REASON} />
      </>
    );
  }
  return (
    <Button asChild size="sm" variant="secondary" data-testid="plan-edit">
      <Link to={withReturnTo(`/planning/plans/${version.planId}/versions/${version.version}/edit`, back)}>
        <ActionIcon.edit className="h-4 w-4" aria-hidden="true" />
        Edit draft
      </Link>
    </Button>
  );
}

/**
 * The Version card's head actions (page 34 rulings 4, 11, 17): the Read-only hint for read-only roles; for plan writers
 * on the current version "Edit draft" (open versions) or "Create new version" (approved). An earlier version has none.
 */
export function VersionCardActions({ version, isCurrent }: { version: PlanVersionView; isCurrent: boolean }) {
  const { canWritePlans } = useCapabilities();
  const back = useVersionBack(version.version);
  if (!isCurrent) return null;
  const open = version.approvalState === 'draft' || version.approvalState === 'submitted';
  return (
    <>
      <ReadOnlyHint />
      {canWritePlans && open && <EditDraft version={version} back={back} />}
      {canWritePlans && !open && (
        <span data-testid="frozen-version">
          <Button asChild size="sm" data-testid="plan-new-version">
            <Link to={withReturnTo(`/planning/plans/${version.planId}/versions/new`, back)}>Create new version</Link>
          </Button>
        </span>
      )}
    </>
  );
}
