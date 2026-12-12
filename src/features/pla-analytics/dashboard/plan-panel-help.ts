import type { ReconciliationTrendBucketView } from '@/api/v2/types/pla-analytics';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { formatQuantity, QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import type { DigitSystem } from '@/lib/dates';

/** The "?" of the panel (owner P01 D4): the identity with the live figures, and the one rule that is hard to guess. */
export function planPanelHelp(total: ReconciliationTrendBucketView | undefined, digits?: DigitSystem): CardHelpContent {
  const q = (value: string | null) => formatQuantity(value, total?.uom, QUANTITY_DIGITS, digits);
  const identity = total ? [`${q(total.explained)} + ${q(total.unexplained)} = ${q(total.shortfall)}`] : [];
  return {
    title: 'Plan vs production',
    sections: [
      { heading: 'Formula', lines: ['Explained by causes + Not explained by a cause = Below plan', ...identity] },
      { heading: 'Below plan', text: "Each period's output under its plan, added up; a period above plan does not offset another." },
    ],
  };
}
