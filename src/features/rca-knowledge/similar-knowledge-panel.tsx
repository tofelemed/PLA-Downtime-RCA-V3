import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSimilarKnowledge } from '@/api/v2/queries/rca-knowledge';
import type { RcaKnowledgeSimilarView } from '@/api/v2/types/rca-knowledge';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { MATCH_LABELS } from './model/knowledge-filters';
import { LessonStatusBadge } from './components/lesson-status-badge';
import { QualityScore } from './components/quality-score';

export interface SimilarKnowledgePanelProps {
  eventId: string;
  /** opt-in (page 20): the card around the panel names it, so the panel has no heading or region of its own */
  headingHidden?: boolean;
  /** opt-in (page 20): the empty result in the page's own words instead of the generic one */
  emptyText?: string;
  /** opt-in (page 20): each entry's lesson status, page 24's badge */
  showLesson?: boolean;
  /** opt-in (page 30, fix round 30.4): the empty result as one muted line instead of the empty-state block */
  quietEmpty?: boolean;
}

const NAME = 'Similar past investigations';
/** the title is the row's keyboard path (`rowsHaveLink`); it reads as the row's text, no link colour (owner rows rule) */
const TITLE_LINK = 'rounded-sm text-foreground no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** The event page keeps its own heading and region; page 20's card supplies both. */
function Frame({ headingHidden, children }: { headingHidden: boolean; children: ReactNode }) {
  if (headingHidden) return <div data-testid="similar-knowledge">{children}</div>;
  return (
    <section className="space-y-1" aria-label={NAME} data-testid="similar-knowledge">
      <h4 className="text-sm font-semibold">{NAME}</h4>
      {children}
    </section>
  );
}

/** What matched, in words ("Same asset, same reason"): one value, never the server's codes. */
function matchedText(item: RcaKnowledgeSimilarView): string {
  const words = item.matchedOn.map((match) => MATCH_LABELS[match] ?? 'similar entry').join(', ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function columnsOf(showLesson: boolean): DataTableColumn<RcaKnowledgeSimilarView>[] {
  const columns: Array<DataTableColumn<RcaKnowledgeSimilarView> | null> = [
    {
      id: 'title',
      header: 'Entry',
      cell: (item) => (
        <Link className={TITLE_LINK} to={`/rca-knowledge-base/${item.id}`}>
          {item.title}
        </Link>
      ),
    },
    { id: 'matched', header: 'Matched on', cell: matchedText },
    showLesson ? { id: 'lesson', header: 'Lesson', cell: (item) => <LessonStatusBadge status={item.lessonStatus} />, nowrap: true } : null,
    { id: 'quality', header: 'Record quality', cell: (item) => <QualityScore score={item.qualityScore} />, align: 'right', nowrap: true },
  ];
  return columns.filter((column): column is DataTableColumn<RcaKnowledgeSimilarView> => column !== null);
}

/**
 * "Similar past investigations" of an event (owner decision 2026-10-12): knowledge entries the server ranks by the
 * event's asset, reason code and unit, on the shared table (one value per cell; the whole row opens the entry). Shown in
 * the event page's Investigation dialog and in Start investigation.
 */
export function SimilarKnowledgePanel({ eventId, headingHidden = false, emptyText, showLesson = false, quietEmpty = false }: SimilarKnowledgePanelProps) {
  const navigate = useNavigate();
  const similar = useSimilarKnowledge(eventId);
  const items = similar.data ?? [];
  const state = dataStateOf(similar, { isEmpty: items.length === 0 });
  if (quietEmpty && state === 'empty') {
    return (
      <Frame headingHidden={headingHidden}>
        <p className="text-sm text-muted-foreground">{emptyText ?? 'No similar past investigation found.'}</p>
      </Frame>
    );
  }
  return (
    <Frame headingHidden={headingHidden}>
      {/* the own empty words only for an empty result: an error keeps its own message and Retry */}
      <DataState state={state} error={similar.error} onRetry={() => similar.refetch()} detail={state === 'empty' ? emptyText : undefined}>
        <DataTable
          caption={NAME}
          columns={columnsOf(showLesson)}
          rows={items}
          getRowKey={(item) => item.id}
          pager="none"
          density="compact"
          onRowClick={(item) => navigate(`/rca-knowledge-base/${item.id}`)}
          rowsHaveLink
        />
      </DataState>
    </Frame>
  );
}
