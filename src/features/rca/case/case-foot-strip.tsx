import { useLocation } from 'react-router-dom';
import { PageFootStrip } from '@/features/ux-kit/band';
import { caseDatesText, nextSectionOf, subPathOf } from '../model/case-sections';
import { useRcaFormat } from '../use-rca-format';
import { useCaseWorkspace } from './case-context';

/**
 * The workspace foot strip (page 19 ruling 6): "Opened 18 Oct · target 30 Nov · closed 18 Oct" (the set dates, short
 * plant form) and "Next: <tab> →" in work order, none after History. A sub-page carries its tab's strip. The link keeps
 * the query and the navigation state, as the tabs do.
 */
export function CaseFootStrip() {
  const { rca, basePath } = useCaseWorkspace();
  const { pathname, search, state } = useLocation();
  const { shortDay } = useRcaFormat();
  const next = nextSectionOf(subPathOf(pathname, basePath));
  return (
    <PageFootStrip
      testId="case-foot-strip"
      summary={caseDatesText(rca, shortDay)}
      next={next ? { to: `${basePath}${next.path}${search}`, label: next.label, state } : undefined}
    />
  );
}
