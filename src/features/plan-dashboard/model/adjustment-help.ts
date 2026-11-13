import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { ADJUSTMENT_KIND_LABELS } from './actuals-labels';

/** What each "Corrects" choice changes once approved (backend `applyAdjustments`; SME E3: rework is never good output). */
export const ADJUSTMENT_KIND_HELP: Readonly<Record<string, string>> = {
  gross: 'Everything made. Where the product’s actuals are measured as gross, good output follows (gross − rejects).',
  good: 'First-pass conforming output; changes good output directly.',
  reject: 'Non-conforming output. Where the actuals are measured as gross, good output moves by the same quantity the other way.',
  rework: 'Rework accepted after the fact. It is recovered output, never first-pass good, so it changes neither good nor gross output.',
};

/** What "Basis" records: it is shown to the approver and does not change how the quantity is applied. */
export const ADJUSTMENT_BASIS_HELP = 'Measured (a recount, a weighing, a lab result) or Estimated. It is recorded with the adjustment and shown to the approver.';

const kindTerms = () => Object.entries(ADJUSTMENT_KIND_LABELS).map(([kind, label]) => ({ term: `Corrects: ${label}`, text: ADJUSTMENT_KIND_HELP[kind] ?? '' }));

/**
 * The one help of the "Actuals adjustment" card (owner D10; page 11 ruling 5): what a proposal does, every field, who
 * decides, when it is refused and how a declared period takes its actual. The sentence that left the header ("A manager
 * approver who is not you approves it") and the label examples stand here.
 */
export function adjustmentFormHelp(): CardHelpContent {
  return {
    eyebrow: 'Production period',
    title: 'About actuals adjustments',
    sections: [
      { heading: 'What it does', text: 'Proposes a correction of one product’s measured actuals in this period, for example after a weighbridge recount or a lab result. The measured data never change: once approved, the period is recalculated and the adjustment counts as its own part of the product’s actuals.' },
      {
        heading: 'Fields',
        terms: [
          { term: 'Product', text: 'The product whose actuals you correct. A period holds one part per product run; a product that runs twice shows its time in the period.' },
          ...kindTerms(),
          { term: 'Change', text: 'The correction in the product’s unit, with its sign: a negative number lowers the figure, a positive one raises it. Not zero.' },
          { term: 'Basis', text: ADJUSTMENT_BASIS_HELP },
          { term: 'Reason, Evidence', text: 'Why the measured figure is wrong, and where the proof is: a ticket, report or sample number.' },
          { term: 'Measured from, to', text: 'Optional: when the corrected quantity was measured, both ends or neither, inside the product’s time in the period. The end is not included.' },
        ],
      },
      { heading: 'Who decides', text: 'A manager approver who is not you approves or rejects it on the period’s Actuals & quality tab; the author can never decide their own adjustment. Until then it waits for approval and changes nothing.' },
      { heading: 'When it is refused', text: 'When the correction would make the product’s actuals impossible (negative gross, good or rejects, or good above gross, counting adjustments already approved), when the measurement window lies outside the product’s time, or when a recalculation has replaced the product’s part of the period. The message names which.' },
      { heading: 'Declared periods', text: 'On a period accounted on the declared basis, the statement takes actual good production from the day’s production loss event. The measured actuals that an adjustment corrects count there only when that event carries no actual.' },
    ],
  };
}
