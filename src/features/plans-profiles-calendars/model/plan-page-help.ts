import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Plan';

/** The Version card's help (page 34 ruling 4): what a version is, its states, its facts and products. */
export function planVersionHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About plan versions',
    sections: [
      { heading: 'What a version is', text: 'A plan changes through versions. Each version holds the unit, the window, the basis, the targets and the products. The approved version is in force; the band marks it "(in force)", and a later version takes over only once it is approved. Other versions open read-only from the band or the history.' },
      {
        heading: 'States',
        lines: [
          'Draft → Submitted for approval → Approved.',
          'Approving a version supersedes the plan’s earlier approved version, which stays in force until then.',
          'Approved and superseded versions never change: their periods are frozen, and a change is a new version.',
          'Saving a draft clears its generated periods.',
        ],
      },
      {
        heading: 'Facts',
        terms: [
          { term: 'Basis', text: 'Time-based: the schedule × the planning rate. Quantity-based: the plan target spread over the shifts. Manual: a target per shift.' },
          { term: 'Distribution', text: 'How a plan target is spread over the shifts: by scheduled planning capacity, by explicit product weights, or equally.' },
          { term: 'Plan target', text: 'What the version plans over its window, in the unit of the products’ profiles; a product target replaces it for that product.' },
          { term: 'Window', text: 'When the version applies, on the plant clock, its end excluded.' },
          { term: 'Periods', text: 'When the version’s production periods were generated.' },
        ],
      },
      {
        heading: 'Products',
        terms: [
          { term: 'Campaign', text: 'When the product runs inside the window; empty bounds mean the whole window.' },
          { term: 'Weight', text: 'Used only with explicit product weights.' },
          { term: 'Product target', text: 'Replaces the plan target for this product; "Plan target" when the product shares it.' },
          { term: 'Products run', text: 'One after another; the column shows only when products differ.' },
        ],
      },
      { heading: 'Scenario', text: 'The line under the title names who drafted the version, when, and its scenario. Only an accounting-baseline plan is the target of period accounting.' },
      { heading: 'Declared units', text: 'On a declared unit whose loss accounting policy takes the planned figure from the OT system, period accounting uses that figure instead of this plan’s target.' },
    ],
  };
}

/** The Periods card's help (rulings 9, 10; Ask 34.4): preview, generation, the plan target check and the warnings. */
export function planPeriodsHelp({ declared }: { declared: boolean }): CardHelpContent {
  const sections: CardHelpContent['sections'] = [
    { heading: 'What it does', text: '"Preview periods" lists every shift the version would plan, with its target and capacities; nothing is stored. "Generate periods" stores them; approval needs generated periods. "Distribution for the preview" tries another distribution without saving it.' },
    {
      heading: 'Preview columns',
      terms: [
        { term: 'Date, Shift, Interval', text: 'The plant day, the shift and its time on the plant clock, its end excluded.' },
        { term: 'Scheduled', text: 'The shift’s scheduled time on the published calendar.' },
        { term: 'Target', text: 'The shift’s share of the plan target, or its time × the planning rate.' },
        { term: 'Planning capacity', text: 'The approved planning rate × the scheduled time.' },
        { term: 'Sustained capacity', text: 'The approved sustained rate × the scheduled time, stored with each period.' },
        { term: 'Status', text: 'Eligible, or excluded by the calendar with its kind.' },
      ],
    },
    { heading: 'Plan target check', text: 'Σ compares the preview’s totals with the plan target as exact decimals; generation refuses a mismatch. With nothing to compare, Σ shows the totals only.' },
    { heading: 'Warnings', text: 'Missing profiles or rates, a rate change or a campaign bound inside a shift, a clock change, shifts cut by the window, excluded or outside every product’s campaign, and time without a scheduled shift are listed under the preview with their time.' },
  ];
  if (!declared) return { eyebrow: EYEBROW, title: 'About the periods', sections };
  return {
    eyebrow: EYEBROW,
    title: 'About the periods',
    sections: [...sections, { heading: 'Declared unit', text: 'Declared accounting does not use the sustained capacity: generation stores it with each period and warns when a sustained rate is missing, so the preview shows what will be stored.' }],
  };
}

/** The Approval card's help (rulings 11, 12; Ask 34.1). */
export function planApprovalHelp({ approvalReasonKept }: { approvalReasonKept: boolean }): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About approval',
    sections: [
      { heading: 'Steps', text: 'A production engineer or manager approver submits a draft; a manager approver approves it or returns it to its author with a reason. A submitted version changes only after it is returned to draft.' },
      { heading: 'Separation of duties', text: 'The person who drafted a version cannot approve it. A SuperAdmin may, and the history marks it "Self-approved (SuperAdmin)".' },
      { heading: 'What approval does', text: 'The version becomes the plan of record for its periods. The plan’s earlier approved version is superseded, and reconciled periods in its window get a plan change proposal to review on their period page.' },
      {
        heading: 'Approval reason',
        text: approvalReasonKept ? 'Optional; kept apart from the author’s change reason in the history.' : 'Optional; it replaces the change reason in the history.',
      },
    ],
  };
}

/** The Version history card's help (ruling 14). */
export function planHistoryHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the version history',
    sections: [
      { heading: 'What it shows', text: 'Every version of the plan, newest first. "Open" shows a version read-only; the shown one reads "Shown".' },
      {
        heading: 'Columns',
        terms: [
          { term: 'Content', text: 'Basis, distribution and plan target, in the unit of the version’s profiles; while every version has the same basis and distribution (the Version card’s facts), only the plan target. Open the version to see it with its unit.' },
          { term: 'Approved', text: 'When and by whom; "Self-approved (SuperAdmin)" when the author approved it; "Not yet" on an open version.' },
          { term: 'Replaces', text: 'The approved version this one superseded; on an open version, the version in force it replaces once approved.' },
          { term: 'Change reason', text: 'The author’s reason for the version.' },
          { term: 'Approval reason', text: 'The approver’s reason, when one was given; the column shows only then.' },
        ],
      },
    ],
  };
}
