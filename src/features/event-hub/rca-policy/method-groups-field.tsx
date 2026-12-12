import { useId } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_CONSEQUENCE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { cn } from '@/lib/utils';
import { ANALYSIS_METHOD_KEYS, ANALYSIS_METHOD_LABELS, isOptionalTier, type ConsequenceClass } from './rca-policy-rules-draft';

/** A picked method: the selected surface with primary text (as the sample's toggles). */
const PICKED = 'border-action-primary bg-surface-selected font-semibold text-action-primary hover:bg-surface-selected';
const LAST_GROUP = 'A class needs at least one group.';

type Groups = readonly (readonly string[])[];

interface GroupRowProps {
  name: string;
  index: number;
  group: readonly string[];
  /** why the group cannot be removed; null when it can */
  locked: string | null;
  onToggle: (method: string) => void;
  onRemove: () => void;
}

/** One group: "Group n", the eight methods as toggles by name, and "Remove group" (disabled with its reason). */
function GroupRow({ name, index, group, locked, onToggle, onRemove }: GroupRowProps) {
  const reasonId = useId();
  const format = useNumberFormat();
  return (
    <div role="group" aria-label={`${name} group ${index + 1}`} className="flex flex-wrap items-center gap-1.5">
      <span className="w-full text-xs text-muted-foreground sm:w-16">Group {format.number(index + 1)}</span>
      {ANALYSIS_METHOD_KEYS.map((method) => {
        const picked = group.includes(method);
        return (
          <Button key={method} type="button" size="sm" variant="outline" className={cn('h-8 font-normal', picked && PICKED)} aria-pressed={picked} onClick={() => onToggle(method)}>
            {ANALYSIS_METHOD_LABELS[method]}
          </Button>
        );
      })}
      <Button
        type="button"
        size="sm"
        variant="link"
        className={cn('h-8', locked && 'cursor-not-allowed opacity-50')}
        aria-disabled={locked ? true : undefined}
        aria-describedby={locked ? reasonId : undefined}
        onClick={locked ? undefined : onRemove}
      >
        Remove group
      </Button>
      <DisabledReason id={reasonId} reason={locked} />
    </div>
  );
}

const copy = (groups: Groups): string[][] => groups.map((group) => [...group]);

/** A method toggled in or out of one group; a new method joins at the end, the stored order stays. */
function toggled(groups: Groups, index: number, method: string): string[][] {
  return groups.map((group, at) => {
    if (at !== index) return [...group];
    return group.includes(method) ? group.filter((key) => key !== method) : [...group, method];
  });
}

export interface MethodGroupsFieldProps {
  cls: ConsequenceClass;
  groups: Groups;
  onChange: (groups: string[][]) => void;
}

/**
 * Ask 4: the method groups of one consequence class, picked by name (never the stored keys on screen). Accepting an
 * investigation needs one method of each group. "Add a group" adds an empty row, which is not sent; a required class
 * keeps at least one group.
 */
export function MethodGroupsField({ cls, groups, onChange }: MethodGroupsFieldProps) {
  const name = labelOf(RCA_CONSEQUENCE_LABELS, cls);
  const locked = groups.length === 1 && !isOptionalTier(cls) ? LAST_GROUP : null;
  return (
    <div className="space-y-2">
      {groups.map((group, index) => (
        <GroupRow
          // groups have no identity of their own: a row is its place in the list
          key={index}
          name={name}
          index={index}
          group={group}
          locked={locked}
          onToggle={(method) => onChange(toggled(groups, index, method))}
          onRemove={() => onChange(copy(groups.filter((_, at) => at !== index)))}
        />
      ))}
      <Button type="button" size="sm" variant="link" className="h-8 px-0" onClick={() => onChange([...copy(groups), []])}>
        Add a group
      </Button>
    </div>
  );
}
