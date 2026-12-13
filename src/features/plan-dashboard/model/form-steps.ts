/** One step of a period form (owner P02, step forms): its key, its indicator label and the fields it checks on Next. */
export interface PeriodFormStep<K extends string> {
  key: string;
  label: string;
  fields: readonly K[];
}

/** The messages of `fields` only, from a whole form's check. */
export function pickErrors<K extends string>(errors: Partial<Record<K, string>>, fields: readonly K[]): Partial<Record<K, string>> {
  const own: Partial<Record<K, string>> = {};
  for (const field of fields) {
    if (errors[field]) own[field] = errors[field];
  }
  return own;
}

/** The form's messages with a step's fields replaced by that step's own (cleared when it passes). */
export function withStepErrors<K extends string>(current: Partial<Record<K, string>>, own: Partial<Record<K, string>>, fields: readonly K[]): Partial<Record<K, string>> {
  const next = { ...current };
  for (const field of fields) delete next[field];
  return { ...next, ...own };
}
