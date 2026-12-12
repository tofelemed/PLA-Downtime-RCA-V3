/**
 * "Revision 6" for the event page's state strip (page 30 ruling 7): the newest revision the History view lists — not the
 * row's version counter (`rowVersion`), which also moves on bookkeeping writes; null without the history yet.
 */
export function revisionText(latestRevision: number | null): string | null {
  return latestRevision === null ? null : `Revision ${latestRevision}`;
}
