import type { StatusSlaPolicyView } from '@/api/v2/types/pla-analytics';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { displayCount, plural } from '@/features/ux-kit/format/plural';

/**
 * The help of the Reconciliation & data quality cards (page 6 ruling 17): each "?" is the formula and one rule (owner P01
 * D4, 13 Dec 2026); the period list has none. Numbers are only the server's (period count, slice count, SLA hours) in the
 * plant's digits.
 */
type Count = (value: number) => string;

/** The status card's "?" (owner P01 D4): how the counts fit together with the server's period count, and the one rule. */
export function statusCardHelp(data: { periods: number }, number: Count): CardHelpContent {
  const periods = plural(data.periods, 'period', 'periods', number);
  return {
    title: 'About the reconciliation status',
    sections: [
      { heading: 'Formula', lines: [`Workflow counts add up to the ${periods}.`, `Plan-ledger balance counts add up to the same ${periods}.`, 'Age counts add up to the periods that are not approved.'] },
      { heading: 'Rule', text: 'Each period counts once, by its current revision, approved or not.' },
    ],
  };
}

/** The overdue list's "?" (owner P01 D4): the reconciliation SLA's hours from the response, and the one rule. */
export function overdueCardHelp(sla: Pick<StatusSlaPolicyView, 'submitWithinHours' | 'approveWithinHours'>, number: Count = displayCount): CardHelpContent {
  return {
    title: 'About Overdue',
    sections: [
      { heading: 'Formula', lines: [`Overdue = not submitted within ${number(sla.submitWithinHours)} h, or not approved within ${number(sla.approveWithinHours)} h, after the production day ended`] },
      { heading: 'Rule', text: 'Time waiting for data is not counted.' },
    ],
  };
}

const QUALITY_STATES_RULE =
  'Complete: a quantity with full coverage and no problem found. Partial: the quantity is missing or negative, a problem was found, or coverage is below 100 %. Missing: no quantity and no source. Conflict: sources disagree.';

/** Actuals quality coverage's "?" (owner P01 D4): how the counts fit together with the server's slice count, and the state rule. */
export function qualityCardHelp(slices: number, number: Count = displayCount): CardHelpContent {
  return {
    title: 'About actuals quality coverage',
    sections: [
      { heading: 'Formula', lines: [`Quality state and Coverage each count the same ${plural(slices, 'product part', 'product parts', number)}.`, 'Coverage = time backed by measured data ÷ the product part’s time'] },
      { heading: 'Rule', text: QUALITY_STATES_RULE },
    ],
  };
}
