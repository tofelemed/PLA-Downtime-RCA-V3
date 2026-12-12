import { Button } from '@/features/ux-kit/controls/button';
import { WarningNote } from '@/features/ux-kit/report-look';
import { StatusIcon } from '@/lib/icons';

export interface TimelineIncompleteNoteProps {
  /** the loaded stops, in the plant's digits */
  count: string;
  /** the start of the oldest loaded stop, in the short plant form ("26 Oct 21:14") */
  since: string;
  loading: boolean;
  onMore: () => void;
}

/**
 * Page 14 ruling 17: while older stops are not loaded, the timeline says it is a partial drawing — from when it is
 * drawn — with "Load more stops" inside the note (design system §13.2 rule 11: never fill gaps). It goes once every stop
 * is loaded.
 */
export function TimelineIncompleteNote({ count, since, loading, onMore }: TimelineIncompleteNoteProps) {
  const more = (
    <Button size="sm" variant="outline" disabled={loading} onClick={onMore}>
      {loading && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
      Load more stops
    </Button>
  );
  return (
    <WarningNote lead="Timeline is incomplete:" testId="timeline-incomplete" action={more}>
      {`the ${count} newest stops are drawn; stops that started before ${since} are not drawn yet.`}
    </WarningNote>
  );
}
