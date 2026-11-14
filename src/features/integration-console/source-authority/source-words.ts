import { ACTUALS_SOURCE_LABELS } from '@/features/plan-dashboard/model/actuals-labels';
import { FALLBACK_CONDITIONS, SOURCE_CLASS_OPTIONS } from './hierarchy-form';

/** A source in words ("PI counter"), the stored code when it has no label. */
export const sourceLabel = (source: string): string => ACTUALS_SOURCE_LABELS[source] ?? source;

/** The editor's label of a source class ("Calibrated primary totalizer", page 58 ruling 10); null without a class. */
export const classLabel = (sourceClass: string | null): string | null => SOURCE_CLASS_OPTIONS.find((option) => option.value === sourceClass)?.label ?? null;

const conditionWord = (condition: string) => FALLBACK_CONDITIONS.find((option) => option.value === condition)?.label.toLowerCase() ?? condition;

/** "missing or stale", "missing, stale or in conflict with another source" (page 58 ruling 9). */
export function conditionsText(conditions: readonly string[]): string {
  const words = conditions.map(conditionWord);
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
}
