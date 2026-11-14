import type { CardHelpContent } from '@/features/ux-kit/card-help';

export interface PlanListHelpInput {
  /** the list names each plan's approved version in force (the field is on the rows) */
  inForceKnown: boolean;
}

const IN_FORCE_SHOWN = 'While the latest version is still open, a second line names the approved version in force: it stays the plan of record until the latest one is approved.';
const IN_FORCE_UNKNOWN = 'Current version shows the latest version; an earlier approved version stays in force until the latest one is approved.';

/** The help of the Plan list card (page 33 ruling 9; order: owner D25, UI review 33.1): what it shows, its columns, the version states, a plan's use and who changes it. */
export function planListHelp({ inForceKnown }: PlanListHelpInput): CardHelpContent {
  return {
    eyebrow: 'Plans',
    title: 'About the plan list',
    sections: [
      {
        heading: 'What it shows',
        text: 'Every plan of the plant with its latest version, newest window first, 20 per page. A row opens the plan; "Periods" opens its period accounting.',
      },
      {
        heading: 'Columns',
        terms: [
          { term: 'Plan', text: 'The plan’s name.' },
          { term: 'Unit', text: 'The unit the plan is for.' },
          { term: 'Window', text: 'When the latest version applies, on the plant clock, its end excluded.' },
          { term: 'Basis', text: 'How the targets are set: from the schedule and the planning rate, from a plan target, or shift by shift.' },
          { term: 'Current version', text: 'The latest version’s number and state.' },
          { term: 'Period accounting', text: 'The plan’s production periods with their accounting.' },
        ],
      },
      {
        heading: 'Versions and states',
        lines: [
          'Draft → Submitted for approval → Approved.',
          'Approving a version supersedes the plan’s earlier approved version.',
          'Approved and superseded versions never change: a change is a new version.',
          inForceKnown ? IN_FORCE_SHOWN : IN_FORCE_UNKNOWN,
        ],
      },
      {
        heading: 'What a plan is used for',
        text: 'The approved version of an accounting-baseline plan is the target of period accounting. On a declared unit whose loss accounting policy takes the planned figure from the OT system, period accounting uses that figure instead.',
      },
      {
        heading: 'Who can change plans',
        text: 'Production engineers and manager approvers create plans and versions; manager approvers approve them, never a version they drafted.',
      },
    ],
  };
}
