import type { ReactNode } from 'react';
import { CaseSubPageHead, type CaseSubPageHeadProps } from './case-sub-page-head';

export interface CaseSubPageFrameProps extends Omit<CaseSubPageHeadProps, 'testId'> {
  testId?: string;
  children: ReactNode;
}

/**
 * The frame of every sub page of an investigation (owner P03 D16): `CaseSubPageHead` (one h1 "<investigation> › <page>",
 * the parent link, the page's commands top right, the label row kept, no tab row), then the page. Tool pages, the
 * evidence item and form, the action record, Add action and Edit problem use it.
 *
 * @example
 * <CaseSubPageFrame title="5-Why" parentPath="/analysis" actions={<Button>Save 5-Why</Button>}>
 *   <FiveWhyTool />
 * </CaseSubPageFrame>
 */
export function CaseSubPageFrame({ testId = 'case-sub-page', children, ...head }: CaseSubPageFrameProps) {
  return (
    <div className="space-y-4" data-testid={testId}>
      <CaseSubPageHead {...head} />
      {children}
    </div>
  );
}
