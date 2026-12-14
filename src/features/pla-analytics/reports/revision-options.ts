/**
 * The two choices of the Revision select (owner-approved Reports redesign, 24 Oct 2026): approved
 * figures only (the default, `approvedOnly=true`), or the approved revision else the open draft
 * (`approvedOnly=false`, URL `approved=0`). Owner D6 (11 Nov 2026) and 14 Dec 2026: the second reads "All periods", so
 * "Provisional" shows once on a screen, as the card's warning badge. Shared by Reports, PLA and Downtime.
 */
export const REVISION_OPTIONS = {
  approved: 'Approved only',
  shown: 'All periods',
} as const;
