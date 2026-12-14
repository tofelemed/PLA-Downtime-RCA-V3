import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { pageNameOf } from '@/features/auth/navigation-items';
import { PageHeader } from '@/features/ux-kit/page-layout';
import { listExitOf } from '../model/case-sections';
import { CaseSelect } from './case-select';

export interface CaseHeaderProps {
  caseId: string;
  /** the open investigation's title; null while it loads or when it fails (the header stays, with its way back) */
  caseTitle: string | null;
  /** the loaded investigation's More menu and workflow moves, after the dropdown */
  actions?: ReactNode;
}

/**
 * The workspace's title line (owner P03 D5): "RCA analysis › <investigation>", the parent the way back to the list with the
 * query it was opened from; top right the investigation dropdown, then More and the role's workflow moves. It renders while
 * the investigation loads ("Investigation") and when it fails, so another one can be chosen.
 */
export function CaseHeader({ caseId, caseTitle, actions }: CaseHeaderProps) {
  const { state } = useLocation();
  return (
    <PageHeader
      parent={{ to: listExitOf(state), label: pageNameOf('/rca') }}
      title={caseTitle ?? 'Investigation'}
      actions={
        <>
          <CaseSelect caseId={caseId} title={caseTitle} />
          {actions}
        </>
      }
    />
  );
}
