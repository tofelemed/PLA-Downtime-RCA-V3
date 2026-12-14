import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/** The one part every Valuation help ends with (page 55 ruling 6; the old revaluation ⓘ, in substance). */
const APPROVAL: HelpSection = {
  heading: 'What approval does',
  text: 'Approving revalues the periods it covers: open periods are recalculated, approved periods get a change proposal to review, never an overwrite. Lost tonnes never change. A period without an approved rate shows its value as not valued, never zero.',
};

/** The Policy versions card's "?" (owner 14 Dec 2026: the hard rules only). */
export function policiesHelp(): CardHelpContent {
  return {
    eyebrow: 'Valuation',
    title: 'About policy versions',
    sections: [
      {
        heading: 'In force',
        text: 'The newest approved version whose start has passed. It stays in use until the next approved version starts; a version that is not approved never replaces it.',
      },
      { heading: 'Valuation view', text: 'One view at a time values the losses; views are never added together. USD only, nothing is converted.' },
      APPROVAL,
    ],
  };
}

/** The Demand statuses card's "?" (owner 14 Dec 2026: the hard rule only). */
export function demandHelp(): CardHelpContent {
  return {
    eyebrow: 'Valuation',
    title: 'About demand statuses',
    sections: [
      {
        heading: 'Rule',
        text: 'Lost output counts as a lost sale only where an approved status says the product was sold out; elsewhere the economic view shows the tonnes with no lost-sales value. Without any status it stays unvalued.',
      },
    ],
  };
}

/** The policy version card (page 55 ruling 11). */
export function policyVersionHelp(): CardHelpContent {
  return {
    eyebrow: 'Valuation policy',
    title: 'About this policy version',
    sections: [
      { heading: 'Settings', text: 'The default valuation view, the reporting currency (USD), how time-based costs are handled, and the economic view’s rules, as the approver signs them.' },
      { heading: 'Frozen', text: 'An approved version never changes; a change is a new version. A version that does not state a setting uses the default named beside it.' },
      { heading: 'Who approves', text: 'A finance approver who did not write the version.' },
      APPROVAL,
    ],
  };
}

/** The new policy version's Details card (page 55 ruling 12); `selfNote` is the SuperAdmin sentence (QA N4) or ''. */
export function policyFormHelp(selfNote = ''): CardHelpContent {
  return {
    eyebrow: 'Valuation policy',
    title: 'About policy details',
    sections: [
      { heading: 'Saving', text: `Saved as a version that is not approved; it values nothing until a finance approver who did not write it approves it.${selfNote}` },
      { heading: 'Commissioning backdate', text: 'A version may start before today only with a reason; approved figures in its range then get change proposals when you choose so.' },
      APPROVAL,
    ],
  };
}
