import type { RealizedView } from '@/api/v2/types/rca';
import { DurationText } from '@/features/ux-kit/duration-text';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { NumberText } from '@/features/ux-kit/number-text';
import { RealizedFigure } from '../components/realized-figure';

/** Expected or observed as sent: a duration for downtime, else a count with two decimals. */
function Amount({ metric, value }: { metric: string; value: string }) {
  return metric === 'downtime_seconds' ? <DurationText seconds={value} /> : <NumberText value={value} fractionDigits={QUANTITY_DIGITS} />;
}

/**
 * The realised difference of one verified action (page 19 ruling 36, controller ruling F3b): the shared words — "0.01
 * fewer recurrences than expected", "1 h 05 min more downtime than expected", "As expected" — with the server's expected
 * and observed figures kept as facts. No minus: the word carries the direction.
 */
export function ActionRealized({ realized }: { realized: RealizedView }) {
  return (
    <p data-testid="realized">
      <RealizedFigure metric={realized.metric} difference={realized.difference} /> (expected <Amount metric={realized.metric} value={realized.expected} />, observed{' '}
      <Amount metric={realized.metric} value={realized.observed} />)
    </p>
  );
}
