import type { ReactNode } from 'react';
import { AnalysisPageNav } from '@/features/analysis-navigation/analysis-page-nav';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { RELIABILITY_PAGES } from './reliability-pages';

export interface ReliabilityFrameProps {
  /** the page's menu name ("Bad actors", "Recurring causes", "Cause portfolio") */
  title: string;
  /** the page's foot strip, last (`ReliabilityFootStrip`) */
  foot?: ReactNode;
  /** the band, then the page's card */
  children: ReactNode;
}

/**
 * The frame of the three Asset reliability analysis pages (pages 21–23, rulings S1, S2): the eyebrow "Asset
 * reliability" with the menu name as title, the tab row "Bad actors · Recurring causes · Cause portfolio" (real links;
 * each opens with its own defaults, no filter carried), the page's band and card, then its foot strip.
 */
export function ReliabilityFrame({ title, foot, children }: ReliabilityFrameProps) {
  return (
    <Page width="wide">
      <div className="space-y-5">
        <PageHeader eyebrow="Asset reliability" title={title} />
        <AnalysisPageNav label="Reliability analysis pages" pages={RELIABILITY_PAGES} />
        {children}
        {foot}
      </div>
    </Page>
  );
}
