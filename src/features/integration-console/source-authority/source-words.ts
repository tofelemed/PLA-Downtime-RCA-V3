import { ACTUALS_SOURCE_LABELS } from '@/features/plan-dashboard/model/actuals-labels';
import { FALLBACK_CONDITIONS, SOURCE_CLASS_OPTIONS } from './hierarchy-form';

/** A source in words ("PI counter"), the stored code when it has no label. */
export const sourceLabel = (source: string): string => ACTUALS_SOURCE_LABELS[source] ?? source;

/** The editor's label of a source class ("Calibrated primary totalizer", page 58 ruling 10); null without a class. */
export const classLabel = (sourceClass: string | null): string | null => SOURCE_CLASS_OPTIONS.find((option) => option.value === sourceClass)?.label ?? null;

/** In a sentence a label with a slash reads in words ("Incomplete / bad quality", UI review 58.3). */
const SENTENCE_WORDS: Readonly<Record<string, string>> = { primary_bad_quality: 'of incomplete or bad quality' };

const conditionWord = (condition: string) =>
  SENTENCE_WORDS[condition] ?? FALLBACK_CONDITIONS.find((option) => option.value === condition)?.label.toLowerCase() ?? condition;

/** The editor's order (missing, stale, incomplete or bad quality, in conflict); an unknown condition goes last. */
const editorRank = (condition: string) => {
  const index = FALLBACK_CONDITIONS.findIndex((option) => option.value === condition);
  return index < 0 ? FALLBACK_CONDITIONS.length : index;
};

/**
 * "missing or stale", "missing, stale or in conflict with another source" (page 58 ruling 9), always in the editor's
 * order whatever order the author ticked them (UI review 58.10; the stored value is unchanged). A part that holds an "or"
 * itself takes the serial comma: "missing, stale, or of incomplete or bad quality" (UI review 58.3).
 */
export function conditionsText(conditions: readonly string[]): string {
  const words = [...conditions].sort((a, b) => editorRank(a) - editorRank(b)).map(conditionWord);
  if (words.length <= 1) return words.join('');
  const serial = words.some((word) => word.includes(' or ')) ? ',' : '';
  return `${words.slice(0, -1).join(', ')}${serial} or ${words[words.length - 1]}`;
}
