import type { ReactNode } from 'react';
import { CaseSubPageHead } from '../case-sub-page-head';

export interface SubPageHeadProps {
  /** the sub page's name ("5-Why", "Add evidence", an evidence item's title) */
  title: string;
  /** the tab the parent link returns to, under the investigation's base path ("/analysis", "/evidence") */
  parentPath: string;
  /** a small status on the title's line (a save state) */
  aside?: ReactNode;
  /** the page's buttons at the right end (Save, Edit …), header-sized */
  actions?: ReactNode;
  testId?: string;
}

/**
 * The title line of an analysis or evidence sub page (P03 D16): the workspace's one sub page head (`CaseSubPageHead`) —
 * the page's h1 "<investigation> › <page>", the investigation a link back to the tab the page belongs to (keeping the
 * query), the page's buttons at the right end, the investigation's label row kept and the tab row hidden.
 */
export function SubPageHead({ title, parentPath, aside, actions, testId = 'sub-page-head' }: SubPageHeadProps) {
  return <CaseSubPageHead title={title} parentPath={parentPath} titleAside={aside} actions={actions} testId={testId} />;
}
