import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

/** The one part every Valuation help ends with (page 55 ruling 6; the old revaluation ⓘ, in substance). */
const APPROVAL: HelpSection = {
  heading: 'What approval does',
  text: 'Approving revalues the periods it covers: open periods are recalculated, approved periods get a change proposal to review, never an overwrite. Lost tonnes never change. A period without an approved rate shows its value as not valued, never zero.',
};

/** The Policy versions card (page 55 rulings 3, 6). */
export function policiesHelp(): CardHelpContent {
  return {
    eyebrow: 'Valuation',
    title: 'About policy versions',
    sections: [
      { heading: 'What it shows', text: 'Every valuation policy version of the plant, newest first, 20 per page. A row opens the version and its approval.' },
      { heading: 'Default valuation view', text: 'One view at a time values the losses; views are never added together.' },
      { heading: 'Reporting currencies', text: 'Every valued loss is stored in each reporting currency (IRR and USD).' },
      {
        heading: 'In force',
        text: 'Valuation uses the newest approved version whose start has passed, marked "In force". An approved version stays in use until the next approved version starts, where its Valid ends; a newer version that is not approved never replaces it. Version 1 is the earlier setup, kept as history.',
      },
      { heading: 'Who changes them', text: 'Finance maintainers write a new version; a finance approver who did not write it approves it.' },
      APPROVAL,
    ],
  };
}

/** The Exchange rates card (page 55 rulings 6, 7). */
export function fxRatesHelp(): CardHelpContent {
  return {
    eyebrow: 'Valuation',
    title: 'About exchange rates',
    sections: [
      { heading: 'What it shows', text: 'Versions per currency pair and rate table: 1 from = rate to, valid up to, not including, the end.' },
      { heading: 'Missing rates', text: 'A loss whose date no approved rate covers keeps no amount in the other currency; nothing is estimated.' },
      { heading: 'Who changes them', text: 'Finance maintainers draft a rate; a finance approver other than the author approves it.' },
      APPROVAL,
    ],
  };
}

/** The Demand statuses card (page 55 ruling 8). */
export function demandHelp(): CardHelpContent {
  return {
    eyebrow: 'Valuation',
    title: 'About demand statuses',
    sections: [
      {
        heading: 'What it decides',
        text: 'Lost output counts as a lost sale only where an approved status says the product was sold out; elsewhere the economic view shows the tonnes with no lost-sales value. Without any status it stays unvalued.',
      },
      { heading: 'Who changes them', text: 'Finance maintainers draft a status; a finance approver other than the author approves it.' },
      APPROVAL,
    ],
  };
}

/** The policy version card (page 55 ruling 11). */
export function policyVersionHelp(): CardHelpContent {
  return {
    eyebrow: 'Valuation policy',
    title: 'About this policy version',
    sections: [
      { heading: 'Settings', text: 'The default valuation view, the reporting currencies, how time-based costs and currencies are handled, and the economic view’s rules, as the approver signs them.' },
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

/** The exchange-rate version card (page 55 ruling 13; the provisional ⓘ text kept). */
export function fxRateHelp(): CardHelpContent {
  return {
    eyebrow: 'Exchange rate',
    title: 'About this exchange rate',
    sections: [
      { heading: 'Rate table', text: 'The policy chooses which rate table converts; 1 from = rate to, valid up to, not including, the end.' },
      {
        heading: 'Provisional rate',
        text: 'A provisional rate converts only dates without an approved final rate, and every value it converts is shown as provisional. Approving the final rate revalues those figures; approved periods get a change proposal.',
      },
      { heading: 'Approving', text: 'A finance approver other than the author approves; the approval can end the approved rate it overlaps at this rate’s start.' },
      APPROVAL,
    ],
  };
}
