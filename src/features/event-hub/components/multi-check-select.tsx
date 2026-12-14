import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ControlPlaceProvider } from '@/features/ux-kit/controls/control-place';

export interface CheckOption {
  value: string;
  label: string;
  /** indentation level (code trees) */
  level?: number;
}

export interface MultiCheckSelectProps {
  label: string;
  options: readonly CheckOption[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  testId?: string;
  /**
   * true: ticks are collected while the list is open and sent once when it closes (one request per
   * choice instead of one per tick); default false sends every tick.
   */
  commitOnClose?: boolean;
  /**
   * opt-in (page 29 ruling 3): the trigger is named by its options, without the "Label:" prefix — this word when none is
   * ticked ("All kinds"), the names of one or two, else `manyLabel` ("3 kinds"). The accessible name keeps the label.
   */
  allLabel?: string;
  /** opt-in, with `allLabel`: the words for three or more ticked ("3 kinds") */
  manyLabel?: (count: number) => string;
  /** opt-in: a fixed trigger width (e.g. "w-40"), so a band line keeps one row */
  widthClass?: string;
}

const sameSelection = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((value) => b.includes(value));

interface SummaryWords {
  all: string;
  many: (count: number) => string;
}

/** QA L19: the chosen names when one or two are chosen ("Shifts: A"), else the count. */
function selectionSummary(current: readonly string[], options: readonly CheckOption[], words: SummaryWords): string {
  if (current.length === 0) return words.all;
  if (current.length > 2) return words.many(current.length);
  return current.map((value) => options.find((option) => option.value === value)?.label ?? value).join(', ');
}

/** Multi-value filter (OR within one dimension, server-side); keyboard reachable checkboxes. */
export function MultiCheckSelect({ label, options, selected, onChange, testId, commitOnClose = false, allLabel, manyLabel, widthClass }: MultiCheckSelectProps) {
  const { number } = useNumberFormat();
  const words: SummaryWords = { all: allLabel ?? 'All', many: (count) => manyLabel?.(count) ?? `${number(count)} selected` };
  const [draft, setDraft] = useState<readonly string[] | null>(null);
  const current = draft ?? selected;
  const emit = (next: string[]) => (commitOnClose ? setDraft(next) : onChange(next));
  const toggle = (value: string, checked: boolean) => emit(checked ? [...current, value] : current.filter((entry) => entry !== value));
  const onOpenChange = (open: boolean) => {
    if (open || draft === null) return;
    if (!sameSelection(draft, selected)) onChange([...draft]);
    setDraft(null);
  };
  const summary = selectionSummary(current, options, words);
  return (
    <Popover onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" data-testid={testId} aria-label={`${label}: ${summary}`} className={cn(widthClass && `${widthClass} justify-between`)}>
          <span className="truncate">{allLabel ? summary : `${label}: ${summary}`}</span>
          <UiIcon.expand className="ml-1 h-3 w-3 shrink-0" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="max-h-80 w-72 overflow-y-auto p-2" align="start">
        <ControlPlaceProvider place={null}>
          <fieldset>
            <legend className="sr-only">{label}</legend>
            {options.length === 0 && <p className="p-2 text-sm text-muted-foreground">Nothing to choose</p>}
            {options.map((option) => {
              const id = `${testId ?? label}-${option.value}`;
              return (
                <label
                  key={option.value}
                  htmlFor={id}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted"
                  style={{ paddingLeft: `${0.5 + (option.level ?? 0) * 0.75}rem` }}
                >
                  <Checkbox id={id} checked={current.includes(option.value)} onCheckedChange={(checked) => toggle(option.value, checked === true)} />
                  {option.label}
                </label>
              );
            })}
            {current.length > 0 && (
              <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => emit([])}>
                Clear
              </Button>
            )}
          </fieldset>
        </ControlPlaceProvider>
      </PopoverContent>
    </Popover>
  );
}
