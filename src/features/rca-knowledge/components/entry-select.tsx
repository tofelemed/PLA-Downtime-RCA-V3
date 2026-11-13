import { useNavigate } from 'react-router-dom';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { BandStepper, type StepAction } from '@/features/plan-dashboard/components/band-stepper';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { UiIcon } from '@/lib/icons';
import { useEntryNeighbours, type Neighbour } from '../hooks/use-entry-neighbours';
import { useEntryOptions } from '../hooks/use-entry-options';
import { entryLink, type NeighbourSide } from '../model/entry-nav';

export interface EntrySelectProps {
  entryId: string;
  /** the open entry's title; null while it loads */
  title: string | null;
  /** the list the entry was opened from (page 24 ruling 20), carried on to every entry chosen here */
  knowledgeSearch: string | undefined;
}

/**
 * The band's entry field (page 25 ruling 2, Ask B1): the open entry's title (a long one ends in "…", the whole title its
 * tooltip), a search over the 100 newest entries of the same list, loaded when the field is first used. Choosing opens
 * that entry and keeps the list.
 */
export function EntrySelect({ entryId, title, knowledgeSearch }: EntrySelectProps) {
  const navigate = useNavigate();
  const { options, load } = useEntryOptions(knowledgeSearch);
  const choose = (next: string[]) => {
    if (!next[0] || next[0] === entryId) return;
    const link = entryLink(next[0], knowledgeSearch);
    navigate(link.to, { state: link.state });
  };
  return (
    <div className="min-w-0 max-w-full flex-1 sm:flex-none" onFocus={load} onPointerDown={load}>
      <ObjectSearchSelect
        mode="single"
        label="Knowledge entry"
        allLabel={title ?? 'Knowledge entry'}
        selectedLabel={title ?? undefined}
        widthClass="w-full sm:w-[32rem]"
        options={options}
        selected={[entryId]}
        onChange={choose}
        testId="entry-select"
      />
    </div>
  );
}

const WORDS: Readonly<Record<NeighbourSide, { label: string; none: string; loading: string; failed: string }>> = {
  newer: { label: 'Newer entry', none: 'No newer entry in this list', loading: 'Looking for the newer entry in this list', failed: 'The newer entry could not be looked up' },
  older: { label: 'Older entry', none: 'No older entry in this list', loading: 'Looking for the older entry in this list', failed: 'The older entry could not be looked up' },
};

/** A stepper's name, the reason it cannot step (null when it can) and where it goes. */
function stepOf(side: NeighbourSide, neighbour: Neighbour, knowledgeSearch: string | undefined): { label: string; reason: string | null; action: StepAction } {
  const words = WORDS[side];
  if (neighbour.entry) return { label: `${words.label}: ${neighbour.entry.title}`, reason: null, action: entryLink(neighbour.entry.id, knowledgeSearch) };
  const reason = neighbour.status === 'ready' ? words.none : words[neighbour.status];
  return { label: words.label, reason, action: { onClick: () => undefined } };
}

/** ‹ the newer and › the older entry of the same list (page 25 ruling 2); without one, the stepper says why (X9). */
export function EntrySteppers({ entry, knowledgeSearch }: { entry: Pick<RcaKnowledgeView, 'id' | 'createdAt'>; knowledgeSearch: string | undefined }) {
  const neighbours = useEntryNeighbours(entry, knowledgeSearch);
  const newer = stepOf('newer', neighbours.newer, knowledgeSearch);
  const older = stepOf('older', neighbours.older, knowledgeSearch);
  return (
    <div className="flex items-center gap-2">
      <BandStepper label={newer.label} reason={newer.reason} action={newer.action}>
        <UiIcon.previous aria-hidden="true" className="h-4 w-4" />
      </BandStepper>
      <BandStepper label={older.label} reason={older.reason} action={older.action}>
        <UiIcon.next aria-hidden="true" className="h-4 w-4" />
      </BandStepper>
    </div>
  );
}
