import { useLocation } from 'react-router-dom';
import { subPathOf } from '../model/case-sections';
import { useCaseWorkspace } from './case-context';
import { PendingDraftNotice } from './definition/pending-draft-notice';
import { ReevaluateNotice } from './overview/reevaluate-notice';

/**
 * The notes slot directly under the case strip (page 19 ruling 7): the kept definition draft on the other tabs, and the
 * re-evaluate notice on Overview only. Each renders nothing when it has nothing to say.
 */
export function CaseNotes() {
  const { basePath } = useCaseWorkspace();
  const { pathname } = useLocation();
  return (
    <>
      <PendingDraftNotice />
      {subPathOf(pathname, basePath) === '' && <ReevaluateNotice />}
    </>
  );
}
