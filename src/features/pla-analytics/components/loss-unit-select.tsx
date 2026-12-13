import type { LossTreeMetric } from '@/api/v2/types/pla-analytics';
import type { LossUnitChoice } from '../hooks/use-loss-unit';
import { BandSelect } from './band-select';

/** The select's value for "no unit" (unknown unit, or the not-valued lines): a select option needs a string. */
const NONE = '';

/**
 * The unit or currency of a loss card, in its head (owner 13 Dec 2026: filters top right of the card); shown only when
 * the totals come in more than one, so a single unit is never a field of its own.
 */
export function LossUnitSelect({ choice, metric }: { choice: LossUnitChoice; metric: LossTreeMetric }) {
  if (choice.units.length < 2) return null;
  const none = metric === 'qty' ? 'Unknown unit' : 'Not valued';
  return (
    <BandSelect<string>
      id="loss-unit"
      label={metric === 'qty' ? 'Unit' : 'Currency'}
      value={choice.unit ?? NONE}
      options={choice.units.map((unit) => unit ?? NONE)}
      labelOf={(unit) => (unit === NONE ? none : unit)}
      onChange={(unit) => choice.choose(unit === NONE ? null : unit)}
    />
  );
}
