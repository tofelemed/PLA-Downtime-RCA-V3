import { PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';

/** The RCA pages' eyebrow (cross-page ruling C-1, owner D20): every page 18–28 reads "Asset reliability". */
const EYEBROW = 'Asset reliability';

/**
 * The workspace header (page 19 ruling 1): the eyebrow and "Investigation", nothing else. The investigation's title is
 * said once, in the band's selector; the browser tab reads "<title> · Investigation" (WCAG 2.4.2). It renders while the
 * investigation loads (`caseTitle` null) and when it fails.
 */
export function CaseHeader({ caseTitle }: { caseTitle: string | null }) {
  useDocumentTitle(caseTitle ? `${caseTitle} · Investigation` : 'Investigation');
  return <PageHeader eyebrow={EYEBROW} title="Investigation" breadcrumbs={false} documentTitle={false} />;
}
