import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The approval rule of a draft, one line (C02, separation of duties). */
export const APPROVAL_RULE =
  "A draft applies after a manager approver other than its author approves it; approving resolves the asset's stops in its validity again. A stop whose impact a person stated keeps it.";

/** The "?" of the Rules card (owner 14 Dec 2026: hard rules only): the three impact meanings and the approval rule. */
export function impactRulesHelp(): CardHelpContent {
  return {
    title: 'About unit impact rules',
    sections: [
      {
        heading: 'Impact on the unit',
        terms: [
          { term: 'Full stop', text: 'The stop is stopped time of the unit. Without a rule every equipment stop is a full stop.' },
          { term: 'Partial', text: 'A share of the rate is lost: a performance loss shown as equivalent downtime, never added to stopped time or the stop count.' },
          { term: 'None', text: 'No production loss, for example when the standby started within the takeover window.' },
        ],
      },
      { heading: 'Approval', text: APPROVAL_RULE },
    ],
  };
}
