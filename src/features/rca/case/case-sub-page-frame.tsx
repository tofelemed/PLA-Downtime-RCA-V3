import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { PageHeader } from '@/features/ux-kit/page-layout';
import { useCaseWorkspace } from './case-context';
import { useClaimCaseFrame } from './case-frame-context';
import { CaseLabels } from './case-labels';
import { PendingDraftNotice } from './definition/pending-draft-notice';

export interface CaseSubPageFrameProps {
  /** the sub page's name after the investigation: "Edit problem", "5-Why", the evidence item's or the action's title */
  title: string;
  /** the page's own commands top right: Save (primary) and Cancel / Copy report… (grey), in the header's size */
  actions?: ReactNode;
  /** opt-in: a small state on the title's line (e.g. "Saved 8 Dec 15:06") */
  titleAside?: ReactNode;
  /** opt-in: the sub page's own labels under its title (an action's status, owner…); the investigation's label row stays below */
  meta?: ReactNode;
  /** where the parent link goes under the investigation: '' (Overview, the default) or a tab such as '/actions' */
  parentPath?: string;
  testId?: string;
  children: ReactNode;
}

/**
 * The frame of every sub page of an investigation (owner P03 D16): the title "<investigation> › <page>" with the
 * investigation as the parent link (back to Overview, or the tab named by `parentPath`, with the query), the page's commands top right, the label row kept
 * (status, locks), and no tab row — the workspace hides its own title line and tabs while this frame is mounted. Tool
 * pages, the evidence item and form, the action record, recommendation forms and Edit problem use it.
 *
 * @example
 * <CaseSubPageFrame title="5-Why" actions={<><Button variant="secondary">Copy report</Button><Button>Save 5-Why</Button></>}>
 *   <FiveWhyTool />
 * </CaseSubPageFrame>
 */
export function CaseSubPageFrame({ title, actions, titleAside, meta, parentPath = '', testId = 'case-sub-page', children }: CaseSubPageFrameProps) {
  const { rca, basePath } = useCaseWorkspace();
  const { search } = useLocation();
  useClaimCaseFrame();
  return (
    <div className="space-y-4" data-testid={testId}>
      <div className="space-y-2">
        <PageHeader parent={{ to: `${basePath}${parentPath}${search}`, label: rca.title }} title={title} titleAside={titleAside} meta={meta} actions={actions} />
        <CaseLabels />
      </div>
      <PendingDraftNotice />
      {children}
    </div>
  );
}
