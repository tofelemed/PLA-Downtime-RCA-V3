import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useSimilarKnowledge } from '@/api/v2/queries/rca-knowledge';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { MATCH_LABELS } from './model/knowledge-filters';
import { LessonStatusBadge } from './components/lesson-status-badge';
import { QualityBadge } from './components/quality-score';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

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

/**
 * "Similar past RCAs" of an event (owner decision 2026-10-12): knowledge entries the server ranks by the
 * event's asset, reason code and unit. Shown in the event detail (RCA is v2 for every plant) and on New investigation.
 */
export function SimilarKnowledgePanel({ eventId, headingHidden = false, emptyText, showLesson = false, quietEmpty = false }: SimilarKnowledgePanelProps) {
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
        <ul className="space-y-1 text-sm">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-1">
              <Link className={LINK_CLASS} to={`/rca-knowledge-base/${item.id}`}>
                {item.title}
              </Link>
              {item.matchedOn.map((match) => (
                // what matched is a classification (R-1): the neutral badge (page 30 ruling 18; page 20 too)
                <StatusBadge key={match} tone="neutral">{MATCH_LABELS[match] ?? match}</StatusBadge>
              ))}
              {showLesson && <LessonStatusBadge status={item.lessonStatus} />}
              <QualityBadge score={item.qualityScore} />
            </li>
          ))}
        </ul>
      </DataState>
    </Frame>
  );
}
