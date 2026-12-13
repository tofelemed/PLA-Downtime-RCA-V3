import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** What the rules mean, today's ⓘ sentence of the Rules card word for word (page 51 ruling 5). */
export const RULES_INFO =
  'How a stop of one piece of equipment affects its unit: without a rule the unit stops; a standby that starts in time holds the output. Drafts apply after another manager approves them.';

/** "About unit impact rules": what it shows, the impact words, approval, declared plants, where drafts wait (ruling 6). */
export function impactRulesHelp(): CardHelpContent {
  return {
    eyebrow: 'Configuration',
    title: 'About unit impact rules',
    sections: [
      { heading: 'What it shows', text: RULES_INFO },
      {
        heading: 'Impact on the unit',
        terms: [
          { term: 'Full stop', text: 'The stop is stopped time of the unit.' },
          { term: 'Partial', text: 'A share of the rate is lost: a performance loss shown as equivalent downtime, never added to stopped time or the stop count.' },
          { term: 'None', text: 'No production loss, for example when the standby started within the takeover window.' },
        ],
      },
      {
        heading: 'Approval',
        text: "A draft applies after another manager approver approves it; approving resolves the asset's stops in its validity again. A stop whose impact a person stated keeps it. Retiring sends them back to full stop unless another rule is in force. Each rule shows who drafted it, who approved it and when.",
      },
      { heading: 'Declared plants', text: "The day's loss is the shortfall the OT system declares; the impact decides the stop figures only." },
      { heading: 'Where drafts wait', text: 'Drafts wait in My work › To approve for a manager approver who did not draft them.' },
    ],
  };
}
