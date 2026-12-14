import { V2ApiError } from '@/api/v2/errors';
import type { useRcaKnowledgeEntry } from '@/api/v2/queries/rca-knowledge';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { StatusIcon } from '@/lib/icons';
import type { EntryCommands } from '../hooks/use-entry-commands';
import { useKnowledgePermissions } from '../use-knowledge-permissions';
import { InvestigationCard } from './entry-facts';
import { LessonCard } from './lesson-card';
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
 * The entry as bento cards in two columns from 1024 px (owner 14 Dec): what was learned (Lesson, then the votes) on the
 * left; where it comes from and how complete it is (Investigation, Record quality) on the right. One column below.
 */
function EntryBody({ entry, commands }: { entry: RcaKnowledgeView; commands: EntryCommands }) {
  const { canVote } = useKnowledgePermissions();
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2" data-testid="knowledge-detail">
      <div className="grid min-w-0 gap-4">
        <LessonCard entry={entry} />
        <VotesCard entry={entry} vote={commands.vote} canVote={canVote} />
      </div>
      <div className="grid min-w-0 gap-4">
        <InvestigationCard entry={entry} />
        <QualityCard entry={entry} />
      </div>
    </div>
  );
}

export interface KnowledgeDetailProps {
  entry: ReturnType<typeof useRcaKnowledgeEntry>;
  commands: EntryCommands;
}

/** One knowledge entry as the server describes it; a refused command shows once above the cards. */
export function KnowledgeDetail({ entry, commands }: KnowledgeDetailProps) {
  if (entry.error instanceof V2ApiError && entry.error.status === 404) return <NotFound />;
  return (
    <DataState state={dataStateOf(entry)} error={entry.error} onRetry={() => entry.refetch()}>
      <div className="space-y-4">
        {commands.error ? <FriendlyErrorAlert error={commands.error} /> : null}
        {entry.data && <EntryBody entry={entry.data} commands={commands} />}
      </div>
    </DataState>
  );
}
