import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { RELIABILITY } from './work-order-names';

/** Today's definition of the operations card, word for word (page 26 ruling 7). */
export const OPERATIONS_INFO =
  'Maintenance operations from the CMMS, linked to the stops they repaired. Diagnosis, repair and functional test count as active repair; other operations do not.';

/**
 * The one "?" of the Operations card (owner 14–15 Dec 2026: the rule and the data basis only): what counts as active
 * repair and the row order, the formula of mean active repair time, and how an operation finds its stop.
 */
export function operationsHelp(): CardHelpContent {
  return {
    eyebrow: RELIABILITY,
    title: 'About work-order operations',
    sections: [
      {
        heading: 'What counts',
        text: `${OPERATIONS_INFO} Start and end are the operation’s actual times, never the work order’s creation or closure; waiting (parts, permit, crew) is taken out. Rows run oldest first.`,
      },
      {
        heading: 'Mean active repair time (MTTR)',
        lines: [
          'Per stop: its diagnosis, repair and test operations, overlapping time counted once, minus waiting. A stop with none of them gives no active repair time.',
          'Mean time to restore production comes from the stop itself, not from these operations; the two are never used one for the other.',
        ],
      },
      {
        heading: 'Stop',
        text: 'An operation that names no stop is linked to the stop of its asset running at the operation start; “Not linked” when there is none.',
      },
    ],
  };
}
