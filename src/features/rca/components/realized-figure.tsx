import { DurationText } from '@/features/ux-kit/duration-text';
import { NumberText } from '@/features/ux-kit/number-text';
import { AS_EXPECTED, realizedDirection, realizedWords } from '../model/realized-difference';

/**
 * One realised difference: "0.01 fewer recurrences than expected" (two decimals), "1 h 05 min more downtime than
 * expected" (a duration, never seconds), or "As expected" at exactly zero. No minus: the word carries the direction.
 */
/** Recurrence differences are averages of counts: two decimals, so 0.0111 reads 0.01, never 0. */
export const RECURRENCE_DIGITS = 2;

export function RealizedFigure({ metric, difference }: { metric: string; difference: string }) {
  const { direction, magnitude } = realizedDirection(difference);
  if (direction === 'same') return <>{AS_EXPECTED}</>;
  const figure = metric === 'downtime_seconds' ? <DurationText seconds={magnitude} /> : <NumberText value={magnitude} fractionDigits={RECURRENCE_DIGITS} />;
  return (
    <>
      {figure} {realizedWords(metric, direction)}
    </>
  );
}
