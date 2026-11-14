import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { delegationsDescription } from '../delegations-description';

const EYEBROW = 'Approval delegations';

/**
 * The list card's help (page 61 ruling 12): what it shows (the old ⓘ word for word, the SuperAdmin sentence for
 * SuperAdmin only), the rules, what a delegation does, ending early and who sees the list (Ask 61.2: plant-wide, so
 * reasons stay short and factual).
 */
export function delegationsHelp(isSuperAdmin: boolean): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About approval delegations',
    sections: [
      { heading: 'What it shows', text: delegationsDescription(isSuperAdmin) },
      {
        heading: 'Rules',
        text: 'A holder delegates their own role; a plant administrator records a delegation for anyone. The person handing over must hold the role on that scope themselves, so a delegated role cannot be passed on. The delegate must be an active member of the plant. Separation of duties applies to the delegate as to the role holder.',
      },
      { heading: 'What it does', text: 'While it is in force, the delegate approves like the role holder, and each decision records "as delegate of <name>".' },
      { heading: 'Ending early', text: 'The person handing over, the delegate or a plant administrator revokes it, with a reason. Decisions already taken stay recorded.' },
      { heading: 'Who sees the list', text: 'Every holder of a delegable role in this plant, so keep reasons short and factual.' },
    ],
  };
}

/** The New delegation dialog's help: each part in one line. */
export function delegationFormHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About a new delegation',
    sections: [
      { heading: 'Who', text: 'You hand over your own role; a plant administrator chooses who hands over. The delegate is an active member of the plant.' },
      { heading: 'What', text: 'Only an approval role the person handing over holds, for the whole plant or one unit.' },
      { heading: 'When', text: 'At most 90 days, in the plant’s time zone and calendar.' },
      { heading: 'Why', text: 'Every holder of a delegable role reads the reason, so keep it short and factual.' },
    ],
  };
}
