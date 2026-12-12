import { useId } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { StatusIcon } from '@/lib/icons';
import { CLOSED_CASE_NOTICE, READ_ONLY_REASON } from '../model/closed-case';
import { useCaseWorkspace } from './case-context';
import { WORKFLOW_ANCHOR } from './workflow/workflow-anchor';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

const CHIP_CLASS = 'ms-auto inline-flex items-center gap-2 whitespace-nowrap text-muted-foreground';

/**
 * The lock chip at the case strip's far end (page 19 ruling 4; QA H1; rca-sme invariant 14 "locks say why"): an RCA
 * writer on a closed investigation reads "Closed: read only" with "Go to workflow" (where an independent manager
 * approver may reopen it); a reader reads "Read only" with who changes investigations on hover and focus. Nothing for a
 * writer on an open investigation. It replaces the closed banner under the tabs.
 */
export function CaseLockChip() {
  const { closed, canWrite, basePath } = useCaseWorkspace();
  const { search, state } = useLocation();
  const reasonId = useId();
  if (canWrite && !closed) return null;
  if (canWrite) {
    return (
      <span className={CHIP_CLASS} data-testid="case-lock">
        <StatusIcon.locked className="h-4 w-4 shrink-0" aria-hidden />
        {CLOSED_CASE_NOTICE}
        <Link className={cn(LINK_CLASS, 'font-medium')} to={`${basePath}${search}#${WORKFLOW_ANCHOR}`} state={state}>
          Go to workflow
        </Link>
      </span>
    );
  }
  return (
    <>
      {/* focusable so keyboard users reach the reason that a pointer gets on hover (design system §13 rule 15) */}
      <span className={CHIP_CLASS} tabIndex={0} title={READ_ONLY_REASON} aria-describedby={reasonId} data-testid="case-lock">
        <StatusIcon.locked className="h-4 w-4 shrink-0" aria-hidden />
        Read only
      </span>
      <span id={reasonId} className="sr-only">
        {READ_ONLY_REASON}
      </span>
    </>
  );
}
