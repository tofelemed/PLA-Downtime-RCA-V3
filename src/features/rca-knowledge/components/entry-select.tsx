import { useNavigate } from 'react-router-dom';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { useEntryOptions } from '../hooks/use-entry-options';
import { entryLink } from '../model/entry-nav';

export interface EntrySelectProps {
  entryId: string;
  /** the open entry's title; null while it loads */
  title: string | null;
  /** the list the entry was opened from (page 24 ruling 20), carried on to every entry chosen here */
  knowledgeSearch: string | undefined;
  /** the header unit (owner P03 D3): the choices are that unit's entries; null = every unit */
  unitId: string | null;
}

/**
 * The header's entry dropdown (page 25 ruling 2; owner P03 D5, as the investigation's): the open entry's title (a long
 * one ends in "…", the whole title its tooltip), a search over the 100 newest entries of the same list in the header
 * unit, loaded when the field is first used. Choosing opens that entry and keeps the list. No ‹ › steppers.
 */
export function EntrySelect({ entryId, title, knowledgeSearch, unitId }: EntrySelectProps) {
  const navigate = useNavigate();
  const { options, load } = useEntryOptions(knowledgeSearch, unitId);
  const choose = (next: string[]) => {
    if (!next[0] || next[0] === entryId) return;
    const link = entryLink(next[0], knowledgeSearch);
    navigate(link.to, { state: link.state });
  };
  return (
    <div className="min-w-0 max-w-full" onFocus={load} onPointerDown={load}>
      <ObjectSearchSelect
        mode="single"
        label="Knowledge entry"
        allLabel={title ?? 'Knowledge entry'}
        selectedLabel={title ?? undefined}
        widthClass="sm:w-56"
        options={options}
        selected={[entryId]}
        onChange={choose}
        testId="entry-select"
      />
    </div>
  );
}
