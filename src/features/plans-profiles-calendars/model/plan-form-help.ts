import type { CardHelpContent } from '@/features/ux-kit/card-help';

export type PlanFormKind = 'create' | 'edit' | 'new-version';

const SAVING: Readonly<Record<PlanFormKind, string>> = {
  create: 'A new plan is saved as draft version 1.',
  edit: 'Saving replaces the draft’s content.',
  'new-version': 'Creating a version saves the next version as a draft; the approved version stays in force until the new one is approved.',
};

const AFTER_SAVING =
  ' A draft is previewed, generated, submitted and approved on the plan’s page; saving a draft clears its generated periods, so they are generated again before approval. The person who saves a version becomes its author and cannot approve it.';

/** The Details card's help (page 35 ruling 3): what saving does, the fields, targets, manual targets, copying, declared units. */
export function planFormHelp(kind: PlanFormKind): CardHelpContent {
  const copying = { heading: 'Copying', text: '"Copy into this plan" copies the unit, basis, plan target, distribution and products with their weights and targets, and the manual targets without their shift starts. It never copies the window, campaign dates, name or scenario.' };
  return {
    eyebrow: 'Plan',
    title: 'About plans and versions',
    sections: [
      { heading: 'What saving does', text: `${SAVING[kind]}${AFTER_SAVING}` },
      {
        heading: 'Fields',
        terms: [
          { term: 'Window', text: 'When the plan applies, on the plant clock; the window ends just before its end time.' },
          { term: 'Campaign', text: 'When a product runs inside the window; empty bounds mean the whole window.' },
          { term: 'Weight', text: 'Used only with explicit product weights.' },
          { term: 'Product target', text: 'Replaces the plan target for that product.' },
          { term: 'Plan target', text: 'The quantity of the window in the product profile unit; on a time basis it is calculated from the schedule and the planning rate.' },
          { term: 'Unit', text: 'Chosen when the plan is created and changeable on its version 1 draft; from version 2 on every version keeps the plan’s unit, which the band names.' },
          { term: 'Scenario', text: 'Set when the plan is created; only an accounting-baseline plan is the target of period accounting.' },
        ],
      },
      { heading: 'Targets', text: 'Shift targets come from approved rates and the published calendar; there is no default rate. The preview on the plan’s page checks shift matching and totals.' },
      { heading: 'Manual shift targets', text: 'Each target needs the exact shift start on the published calendar; shifts not listed get zero. Adding or removing a product clears them.' },
      ...(kind === 'create' ? [copying] : []),
      { heading: 'Declared units', text: 'On a declared unit each period runs one product, and the accounting target may come from the OT system instead of this plan.' },
    ],
  };
}
