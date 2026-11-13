import { V2ApiError } from '@/api/v2/errors';
import { useRcaKnowledgeEntry } from '@/api/v2/queries/rca-knowledge';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { StatusIcon } from '@/lib/icons';
import { useKnowledgePermissions } from '../use-knowledge-permissions';
import { LessonCard } from './lesson-card';
import { PublicationCard } from './publication-card';
import { QualityCard } from './quality-card';
import { VotesCard } from './votes-card';

/** An entry of another plant or outside the caller's units: the server answers 404, and no retry can help (ruling 3). */
function NotFound() {
  return (
    <Alert data-state="not-found">
      <StatusIcon.empty className="h-4 w-4" aria-hidden="true" />
      <AlertTitle>Not found</AlertTitle>
      <AlertDescription>This knowledge entry is not in this plant, or not in your units.</AlertDescription>
    </Alert>
  );
}

/**
 * The entry in two columns from 1024 px (page 25 ruling 4): the lesson on the left; whether to trust it and what to do
 * with it on the right (publication, record quality, votes). One column below, in that order.
 */
function EntryBody({ entry }: { entry: RcaKnowledgeView }) {
  const { canVote } = useKnowledgePermissions();
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" data-testid="knowledge-detail">
      <LessonCard entry={entry} />
      <div className="grid min-w-0 gap-5">
        <PublicationCard entry={entry} />
        <QualityCard entry={entry} />
        {canVote && <VotesCard entry={entry} />}
      </div>
    </div>
  );
}

/** One knowledge entry as the server describes it (case, names, actions, votes, quality). */
export function KnowledgeDetail({ id }: { id: string }) {
  const entry = useRcaKnowledgeEntry(id);
  if (entry.error instanceof V2ApiError && entry.error.status === 404) return <NotFound />;
  return (
    <DataState state={dataStateOf(entry)} error={entry.error} onRetry={() => entry.refetch()}>
      {entry.data && <EntryBody entry={entry.data} />}
    </DataState>
  );
}
