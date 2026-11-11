import { useId } from 'react';
import { ActionIcon, StatusIcon, UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { useCloseOnOutsidePress, useObjectSearch, type ObjectSearchOption } from './use-object-search';

export interface ObjectSearchSelectProps {
  /** what is chosen, as screen readers name the field ("Units") */
  label: string;
  /** shown when nothing is ticked ("All units") */
  allLabel: string;
  /** shown when several are ticked ("2 units") */
  manyLabel: (count: number) => string;
  options: readonly ObjectSearchOption[];
  selected: readonly string[];
  /** called when the list closes, only if the choice changed */
  onChange: (next: string[]) => void;
  testId?: string;
}

/**
 * The band's object selector (owner page pattern, 11 Nov 2026): a search field with a dropdown. Typing filters, the
 * arrow lists everything; several can be ticked and the choice applies when the list closes. No registry list or
 * Clear button beside it (nothing ticked = all).
 */
export function ObjectSearchSelect({ label, allLabel, manyLabel, options, selected, onChange, testId }: ObjectSearchSelectProps) {
  const search = useObjectSearch({ options, selected, onChange });
  const ref = useCloseOnOutsidePress(search.open, search.close);
  const listId = useId();
  const optionId = (index: number) => `${listId}-option-${index}`;
  const summary = summaryOf(search.draft, options, allLabel, manyLabel);
  const activeId = search.open && search.shown[search.active] ? optionId(search.active) : undefined;
  return (
    <div ref={ref} className="relative" onKeyDown={search.onKeyDown} data-testid={testId}>
      <div className="flex h-9 min-w-[14rem] items-center rounded-md border border-input bg-background focus-within:outline focus-within:outline-2 focus-within:outline-offset-[3px] focus-within:outline-[var(--traverse-focus)]">
        <ActionIcon.search className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          role="combobox"
          aria-label={label}
          aria-expanded={search.open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          placeholder={summary}
          value={search.query}
          onChange={(event) => search.type(event.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-foreground"
        />
        <button type="button" aria-label={`Show all ${label.toLowerCase()}`} onClick={search.showAll} className="grid h-full w-8 shrink-0 place-items-center text-muted-foreground hover:text-foreground">
          <UiIcon.chevronDown className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {search.open && <SearchList id={listId} label={label} optionId={optionId} search={search} />}
    </div>
  );
}

function summaryOf(draft: readonly string[], options: readonly ObjectSearchOption[], allLabel: string, manyLabel: (count: number) => string): string {
  if (draft.length === 0) return allLabel;
  if (draft.length === 1) return options.find((option) => option.value === draft[0])?.label ?? manyLabel(1);
  return manyLabel(draft.length);
}

interface SearchListProps {
  id: string;
  label: string;
  optionId: (index: number) => string;
  search: ReturnType<typeof useObjectSearch>;
}

const LIST_CLASS = 'absolute z-overlay mt-1 max-h-64 w-full min-w-[16rem] overflow-auto rounded-md border bg-popover p-1 shadow-md';

/** The dropdown: ticked options keep focus in the field (a press does not move it), "No match" when the filter hides all. */
function SearchList({ id, label, optionId, search }: SearchListProps) {
  if (search.shown.length === 0) return <div id={id} className={cn(LIST_CLASS, 'px-3 py-2 text-sm text-muted-foreground')}>No match</div>;
  return (
    <ul id={id} role="listbox" aria-label={label} aria-multiselectable="true" className={LIST_CLASS}>
      {search.shown.map((option, index) => {
        const ticked = search.draft.includes(option.value);
        return (
          <li
            key={option.value}
            id={optionId(index)}
            role="option"
            aria-selected={ticked}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => search.toggle(option.value)}
            onMouseEnter={() => search.setActive(index)}
            className={cn('flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm', index === search.active && 'bg-accent')}
          >
            <span aria-hidden className={cn('grid h-4 w-4 shrink-0 place-items-center rounded-sm border border-input', ticked && 'border-primary bg-primary text-primary-foreground')}>
              {ticked && <StatusIcon.selected className="h-3 w-3" />}
            </span>
            {option.label}
          </li>
        );
      })}
    </ul>
  );
}
