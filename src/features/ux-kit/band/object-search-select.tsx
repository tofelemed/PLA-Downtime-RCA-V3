import { useEffect, useId } from 'react';
import { ActionIcon, StatusIcon, UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { useFieldSizeClass } from '../controls/control-place';
import { useCloseOnOutsidePress, useObjectSearch, type ObjectSearchOption } from './use-object-search';

export interface ObjectSearchSelectProps {
  /** what is chosen, as screen readers name the field ("Units") */
  label: string;
  /**
   * `multi` (default): several can be ticked, applied when the list closes. `single` (an object page's selector,
   * page 9 ruling 3): no tick boxes, a click or Enter applies the one choice and closes the list.
   */
  mode?: 'multi' | 'single';
  /** shown when nothing is ticked ("All units"); in single mode, while the chosen object is not among the options */
  allLabel?: string;
  /** shown when several are ticked ("2 units"); not used in single mode */
  manyLabel?: (count: number) => string;
  /**
   * single mode: the chosen object's name as the field shows it, when its option says more (a plan's option adds
   * " · <unit>" on a plant with several units; the field shows the plan name, UI review 9.4)
   */
  selectedLabel?: string;
  /**
   * opt-in: a fixed field width. Multi mode (e.g. "sm:w-40"): instead of the 14 rem minimum, so a band line of several
   * fields keeps one row (page 13 F2); in a phone sheet the field still takes the sheet's width. Single mode (e.g.
   * "sm:w-[32rem]" for a knowledge entry's long title, page 25 ruling 21, or "sm:w-56" on the reliability band, page 21
   * S4): instead of `w-80`, still never wider than the band
   */
  widthClass?: string;
  /**
   * opt-in `form`: a form field (page 35's plan copy field, UI review 35.1), as `NativeSelect size="form"`; default
   * `band`. Both are 32 px now (40 px below 768 px, P01 D3)
   */
  size?: 'band' | 'form';
  /** opens the list when the field takes focus (an object page with nothing chosen yet, UI review 9.1) */
  openOnFocus?: boolean;
  /**
   * opt-in (multi mode, page 59 ruling 15): at most `count` can be ticked; at the limit the unticked options are disabled
   * and the list says `reason` ("At most 5 signals per trend.")
   */
  max?: { count: number; reason: string };
  options: readonly ObjectSearchOption[];
  selected: readonly string[];
  /** called when the list closes (single mode: when an object is chosen), only if the choice changed */
  onChange: (next: string[]) => void;
  /**
   * opt-in: hears the typed text, and '' when the list closes or reopens, so the page can ask the server for matching
   * options (page 19's investigation selector, `GET /v2/rcas?q=`); the shown options are still filtered as typed
   */
  onQueryChange?: (query: string) => void;
  testId?: string;
}

/**
 * The band's object selector (owner page pattern, 11 Nov 2026): a search field with a dropdown. Typing filters, the
 * arrow lists everything; several can be ticked and the choice applies when the list closes. No registry list or
 * Clear button beside it (nothing ticked = all). In `single` mode one object is chosen and applied at once.
 */
export function ObjectSearchSelect(props: ObjectSearchSelectProps) {
  const { label, mode = 'multi', options, selected, onChange, onQueryChange, testId } = props;
  const single = mode === 'single';
  const max = limitOf(props, single);
  const search = useObjectSearch({ options, selected, onChange, single, max });
  useEffect(() => {
    onQueryChange?.(search.query);
  }, [onQueryChange, search.query]);
  const ref = useCloseOnOutsidePress(search.open, search.close);
  const listId = useId();
  const optionId = (index: number) => `${listId}-option-${index}`;
  const summary = fieldText(props, search.draft, single);
  const activeId = search.open && search.shown[search.active] ? optionId(search.active) : undefined;
  const sizeClass = useFieldSizeClass();
  return (
    <div ref={ref} className={cn('relative', single && 'max-w-full')} onKeyDown={search.onKeyDown} data-testid={testId}>
      {/* one object's name (a plan) needs more room than a summary ("2 units"); it narrows with a narrow band */}
      <div className={cn(FIELD_CLASS, sizeClass, fieldWidth(single, props.widthClass))}>
        <ActionIcon.search className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          role="combobox"
          aria-label={label}
          aria-expanded={search.open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          placeholder={summary}
          // a name too long for the field ends in "…"; the whole name is its tooltip (design system §13 rule 15)
          title={single ? summary : undefined}
          value={search.query}
          onChange={(event) => search.type(event.target.value)}
          onFocus={props.openOnFocus ? search.openList : undefined}
          className="h-full min-w-0 flex-1 text-ellipsis bg-transparent px-2 outline-none placeholder:text-ellipsis placeholder:text-foreground"
        />
        <button type="button" aria-label={single ? `Open the ${label.toLowerCase()} list` : `Show all ${label.toLowerCase()}`} onClick={search.showAll} className="grid aspect-square h-full shrink-0 place-items-center text-muted-foreground hover:text-foreground">
          <UiIcon.chevronDown className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {search.open && <SearchList id={listId} label={label} optionId={optionId} search={search} single={single} max={max} />}
    </div>
  );
}

/** The opt-in tick limit of a multi field (page 59); a single field has none. */
function limitOf(props: ObjectSearchSelectProps, single: boolean): ObjectSearchSelectProps['max'] {
  return single ? undefined : props.max;
}

/** One object's name (single) needs more room than a summary; a multi field is at least 14 rem; a given width wins. */
function fieldWidth(single: boolean, widthClass: string | undefined): string {
  if (single) return cn(widthClass ?? 'w-80', 'max-w-full');
  return widthClass ?? 'min-w-[14rem]';
}

const FIELD_CLASS =
  'flex items-center rounded-md border border-input bg-background focus-within:outline focus-within:outline-2 focus-within:outline-offset-[3px] focus-within:outline-[var(--traverse-focus)]';

/** What the field shows: "All units", one name, "2 units"; in single mode the chosen object's own name when given. */
function fieldText({ options, allLabel = '', manyLabel = () => '', selectedLabel }: ObjectSearchSelectProps, draft: readonly string[], single: boolean): string {
  if (draft.length === 0) return allLabel;
  if (single && selectedLabel) return selectedLabel;
  if (draft.length === 1) return options.find((option) => option.value === draft[0])?.label ?? (manyLabel(1) || allLabel);
  return manyLabel(draft.length);
}

interface SearchListProps {
  id: string;
  label: string;
  optionId: (index: number) => string;
  search: ReturnType<typeof useObjectSearch>;
  single: boolean;
  max?: { count: number; reason: string };
}

const LIST_CLASS = 'absolute z-overlay mt-1 max-h-64 w-full min-w-[16rem] overflow-auto rounded-md border bg-popover p-1 shadow-md';

/** The dropdown: ticked options keep focus in the field (a press does not move it), "No match" when the filter hides all. */
function SearchList({ id, label, optionId, search, single, max }: SearchListProps) {
  if (search.shown.length === 0) return <div id={id} className={cn(LIST_CLASS, 'px-3 py-2 text-sm text-muted-foreground')}>No match</div>;
  const full = max !== undefined && search.draft.length >= max.count;
  return (
    <ul id={id} role="listbox" aria-label={label} aria-multiselectable={!single} className={LIST_CLASS}>
      {full && <li role="presentation" className="px-2 py-1.5 text-xs text-muted-foreground" data-testid="object-search-max">{max.reason}</li>}
      {search.shown.map((option, index) => {
        const ticked = search.draft.includes(option.value);
        const blocked = full && !ticked;
        return (
          <li
            key={option.value}
            id={optionId(index)}
            role="option"
            aria-selected={ticked}
            aria-disabled={blocked || undefined}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => search.toggle(option.value)}
            onMouseEnter={() => search.setActive(index)}
            className={cn('flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm', index === search.active && 'bg-accent', single && ticked && 'font-semibold', blocked && 'cursor-not-allowed text-muted-foreground')}
          >
            {!single && <TickBox ticked={ticked} />}
            {option.label}
          </li>
        );
      })}
    </ul>
  );
}

function TickBox({ ticked }: { ticked: boolean }) {
  return (
    <span aria-hidden className={cn('grid h-4 w-4 shrink-0 place-items-center rounded-sm border border-input', ticked && 'border-primary bg-primary text-primary-foreground')}>
      {ticked && <StatusIcon.selected className="h-3 w-3" />}
    </span>
  );
}
