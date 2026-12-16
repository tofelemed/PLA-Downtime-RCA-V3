import type { RcaOutcomeView } from '@/api/v2/types/rca';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { basisSentence } from '@/features/ux-kit/labels/value-basis';

const LEDGER = 'The approved loss lines linked to this investigation (the ledger).';

/**
 * The Outcome's one "?" (owner P03 D8, §6): its three bases, with the server's basis sentence for the ledger figure, that
 * they are never added up, the realised-difference formula (in one line, owner 16 Dec 2026) and the D14 rule.
 */
export function outcomeHelp(data: RcaOutcomeView | undefined): CardHelpContent {
  const basis = data ? basisSentence(data.approvedHistoricalLoss.basis) : '';
  return {
    title: 'Outcome',
    sections: [
      {
        heading: 'Three figures, never added up',
        terms: [
          { term: 'Approved historical loss', text: basis ? `${LEDGER} ${basis}` : LEDGER },
          { term: 'Claimed avoided loss', text: 'What the actions claim to avoid (money roles only).' },
          { term: 'Realized difference', text: 'Observed − expected over each verified action’s window; expected = the baseline scaled to that window by run hours.' },
        ],
      },
      { heading: 'Not verifiable yet', text: 'Shown instead of a figure while the verdict is “Not enough evidence yet”.' },
    ],
  };
}
