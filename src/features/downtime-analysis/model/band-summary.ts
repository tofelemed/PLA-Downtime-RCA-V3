import type { ObjectSearchOption } from '@/features/ux-kit/band';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import type { ScheduleFilter, TrendGroup } from './downtime-filters';

/** "All classes", "Planned" … (the options name the field, page 13 ruling 5). */
export const classLabel = (value: ScheduleFilter) => (value === 'all' ? 'All classes' : labelOf(SCHEDULE_CLASS_LABELS, value));

/** "By shift" … "By month". */
export const trendLabel = (value: TrendGroup) => `By ${value}`;

/** What a band search field shows, as words: "All products", the one name, or "2 products". */
export interface ChoiceWords {
  all: string;
  many: (count: number) => string;
}

/** The field's words for its choice, as the field itself reads (the band's phone summary names the same, UI review X2). */
export function choiceSummary(selected: readonly string[], options: readonly ObjectSearchOption[], words: ChoiceWords): string {
  if (selected.length === 0) return words.all;
  if (selected.length === 1) return options.find((option) => option.value === selected[0])?.label ?? words.many(1);
  return words.many(selected.length);
}

/** "Time trend · All products · All classes · By day": the filters line in its controls' words, the parts shown only. */
export function filtersSummary(parts: ReadonlyArray<string | null | undefined | false>): string {
  return parts.filter((part): part is string => Boolean(part)).join(' · ');
}
