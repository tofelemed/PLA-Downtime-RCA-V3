import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { SourceOverrides } from '../hooks/use-source-overrides';
import { OVERRIDABLE_FORM_FIELDS, ownedFieldsOf } from '../model/source-ownership';

export interface SourceOwnedFieldProps {
  /** PATCH / form field names of the wrapped inputs */
  fields: readonly string[];
  overrides: SourceOverrides;
  /** grid placement of the wrapper (e.g. `sm:col-span-2` for a field group) */
  className?: string;
  /** where the value comes from, when more precise than "From <source>" (e.g. the approved impact rule) */
  origin?: string | null;
  /** opt-in: the wrapper holds a group of inputs, so its hint keeps the owned field's name ("From PI (Failure mode)") */
  group?: boolean;
  children: ReactNode;
}

const namesOf = (fields: readonly string[]) => fields.map((field) => OVERRIDABLE_FORM_FIELDS[field] ?? field).join(', ');

/**
 * The hint's words (page 31 ruling 6): "Already overridden · source PI", "From PI"; a group keeps the owned field's name,
 * "From PI (Failure mode)" and "Already overridden · source PI (Failure mode)" (fix round 31.2: the overridden ones).
 */
function hintWords(owned: readonly string[], overrides: SourceOverrides, { origin, group }: Pick<SourceOwnedFieldProps, 'origin' | 'group'>): string {
  const named = group || owned.length > 1;
  const overridden = owned.filter((field) => overrides.overridden.has(field));
  if (overridden.length > 0) return `Already overridden · source ${overrides.source}${named ? ` (${namesOf(overridden)})` : ''}`;
  const from = origin ?? `From ${overrides.source}`;
  return named ? `${from} (${namesOf(owned)})` : from;
}

/**
 * E-5: inputs of fields the source owns, marked "From <source>" and locked until the user chooses
 * "Override…" — then the change is stated to be recorded as an override of the source value (the server
 * records it so). Fields the source does not own render unchanged.
 */
export function SourceOwnedField({ fields, overrides, className, origin, group = false, children }: SourceOwnedFieldProps) {
  const owned = ownedFieldsOf(overrides, fields);
  if (owned.length === 0) return <>{children}</>;
  const unlocked = overrides.isUnlocked(owned);
  return (
    <div className={cn('space-y-1', className)} data-testid={`source-owned-${owned[0]}`} data-unlocked={unlocked}>
      <fieldset disabled={!unlocked} className="contents">
        {children}
      </fieldset>
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground sm:col-span-2" data-testid="source-owned-hint">
        <span>
          {hintWords(owned, overrides, { origin, group })}
          {unlocked ? ' · your change is recorded as an override of the source value.' : ''}
        </span>
        {!unlocked && (
          <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => overrides.unlock(owned)} data-testid="source-override">
            Override…
          </Button>
        )}
      </p>
    </div>
  );
}
