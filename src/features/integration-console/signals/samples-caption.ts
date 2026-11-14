import { plural } from '@/features/ux-kit/format/plural';

/** How many stored samples a preview lists. */
export const SHOWN_SAMPLES = 50;

/** "The first 50 of 312 samples (boundary neighbours marked)", or "12 samples (…)" when all are shown (§13 rule 15). */
export function samplesCaption(total: number, format: (value: number) => string): string {
  if (total > SHOWN_SAMPLES) return `The first ${format(SHOWN_SAMPLES)} of ${format(total)} samples (boundary neighbours marked)`;
  return `${plural(total, 'sample', 'samples')} (boundary neighbours marked)`;
}
