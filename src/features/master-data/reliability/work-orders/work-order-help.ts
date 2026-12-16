import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { RELIABILITY } from './work-order-names';

/** Today's definition of the operations card, word for word (page 26 ruling 7). */
export const OPERATIONS_INFO =
  'Maintenance operations from the CMMS, linked to the stops they repaired. Diagnosis, repair and functional test count as active repair; other operations do not.';

/**
 * The one "?" of the Operations card (owner 14–16 Dec 2026: the rule and the data basis only, a few short lines): what
 * counts as active repair and the row order, the formula of mean active repair time, and how an operation finds its stop.
 */
export function operationsHelp(): CardHelpContent {
  return {
    eyebrow: RELIABILITY,
    title: 'About work-order operations',
    sections: [
      {
        heading: 'Rules',
        lines: [
          'Active repair = diagnosis, repair and functional test operations, at their actual start and end, waiting (parts, permit, crew) taken out. Rows oldest first.',
          'Mean active repair time (MTTR) per stop = its active repair time, overlaps counted once; never the stop’s own time to restore production.',
          'An operation naming no stop goes to the stop of its asset running at the operation start; “Not linked” when there is none.',
        ],
      },
    ],
  };
}
