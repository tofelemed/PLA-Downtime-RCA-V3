import { PendingDraftNotice } from './definition/pending-draft-notice';

/**
 * The notes slot under the header (P03 F5): only the blocking one — unsaved definition edits kept as a draft. The
 * re-evaluate notice became the "!" on the status label with Reopen… in the header and its Dismiss in More.
 */
export function CaseNotes() {
  return <PendingDraftNotice />;
}
