import { useId, type ReactNode } from 'react';

/** A form's native select at the 40 px height of the inputs and date fields beside it (pages 11 and 12, D2-2). */
export const FORM_SELECT_CLASS = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

const PART_CLASS = 'min-w-0 border-t pt-4 first:border-t-0 first:pt-0';

export interface FormPartProps {
  /**
   * the part's title, its group name ("Correction", "Measurement window (optional)"). Opt-in: leave it out for a part
   * whose one field's label already says it (page 35's "Change reason", UI review 35.3): the part keeps its rule
   */
  title?: string;
  /** one muted line under the title that applies to the whole part; it describes the group (a titled part only) */
  hint?: ReactNode;
  children: ReactNode;
  testId?: string;
}

/**
 * A titled part of a form (owner dialog rule: titled parts, aligned columns; page 11 ruling 6): a `fieldset` named by
 * its `legend`, an optional hint, the fields in two columns from 640 px. Parts after the first are separated by a rule.
 * The legend floats so that the rule runs above it instead of through it.
 *
 * @example <FormPart title="Correction"><FormField …/><FormField …/></FormPart>
 */
export function FormPart({ title, hint, children, testId }: FormPartProps) {
  const hintId = useId();
  if (!title) {
    return (
      <div data-testid={testId} className={PART_CLASS}>
        <div className="grid gap-3 sm:grid-cols-2">{children}</div>
      </div>
    );
  }
  return (
    <fieldset aria-describedby={hint ? hintId : undefined} data-testid={testId} className={PART_CLASS}>
      <legend className="float-left mb-1 w-full p-0 text-sm font-semibold">{title}</legend>
      {hint && (
        <p id={hintId} className="clear-both text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <div className="clear-both grid gap-3 pt-2 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
