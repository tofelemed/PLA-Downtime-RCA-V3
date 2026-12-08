import type { LedgerKind } from '@/api/v2/types/period-overview';
import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** The help dialogs of the period page's cards (owner D10; page 10 rulings 18–20): eyebrow the page, titles name the card. */
const EYEBROW = 'Production period';

/** "Loss lines (plan ledger)": candidates, decisions, manual lines, the tolerance line, saving (ruling 18). */
export function lossLinesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About loss lines (plan ledger)',
    sections: [
      { heading: 'What it shows', text: 'The lines that explain this period’s shortfall on the plan ledger: the calculation’s automatic candidates with your decisions, and the manual lines. Saved lines make up the statement above.' },
      {
        heading: 'Automatic candidates',
        terms: [
          { term: 'Proposed', text: 'No decision yet: the candidate counts as calculated.' },
          { term: 'Approved as calculated', text: 'No decision was made before the revision was approved: the approval settled the candidate at its calculated quantity.' },
          { term: 'Accept', text: 'The candidate counts as calculated, with its cause.' },
          { term: 'Adjust', text: 'Another quantity, with a reason.' },
          { term: 'Replace', text: 'Another kind and quantity, with a reason.' },
          { term: 'Reject', text: 'The candidate does not count, with a reason; its quantity goes back to Unaccounted.' },
          { term: 'Not coded', text: 'The stop behind the line has no reason yet; code it in the Event Hub.' },
          { term: 'Candidate changed since the decision', text: 'The calculation changed the candidate after you decided: check it and save again.' },
        ],
      },
      { heading: 'Manual lines', text: 'A loss with its kind, quantity and evidence (linked events, or "no event" with a reason). Only a production accountant writes a bridge (inventory, timing or measurement); a reversal corrects an earlier entry outside this period’s balance.' },
      { heading: 'Tolerance adjustment line', text: 'Written on submission when a difference within the reconciliation tolerance remains; it is never typed by hand.' },
      { heading: 'Saving', text: '"Save lines" saves the whole set at once and recalculates the figures. When the calculation changed meanwhile, "Rebase on the latest" keeps the decisions whose candidates still exist. Lines are edited only on the current draft.' },
    ],
  };
}

/** "Waterfall · <ledger>": bars, colours, the closing check, the ledger and the planned transition (ruling 19). */
export function waterfallHelp(ledger: LedgerKind): CardHelpContent {
  const start = ledger === 'plan' ? 'the plan target' : 'the sustained capacity';
  return {
    eyebrow: EYEBROW,
    title: 'About the waterfall',
    sections: [
      { heading: 'What it shows', text: `How this period goes from ${start} to the actual good production, step by step, on the ${ledger === 'plan' ? 'plan' : 'capacity'} ledger chosen in the band.` },
      { heading: 'Bars and colours', text: 'Grey bars are totals; a loss bar goes down in the loss colour, a recovery goes up in the gain colour. Over-accounted is drawn as a loss. The table under the chart gives each bar’s change and running total.' },
      { heading: 'Closes to actual', text: 'The last running total equals the actual good production. "Does not close" means product parts of the period were left out: the note above the chart names why.' },
      { heading: 'Ledger', text: 'The plan ledger starts at the plan target; the capacity ledger at the sustained rate times the scheduled time. The two are never added.' },
      { heading: 'Planned grade transition', text: 'Grade transition within its standard is already in the plan target, so it is not a loss bar; the line under the table gives it.' },
      { heading: 'Where the rows are', text: 'The bars are not linked: the loss lines above are their rows.' },
    ],
  };
}

/** "Actuals": what each figure of the provenance means (ruling 20; coverage names its whole, pla-sme M5). */
export function actualsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About the actuals',
    sections: [
      { heading: 'What it shows', text: 'Where this period’s actual production comes from, per product: the figures used by the accounting, their source and how complete they are.' },
      {
        heading: 'Figures',
        terms: [
          { term: 'Good', text: 'First-pass production to specification: the statement’s actual good production.' },
          { term: 'Gross', text: 'Everything produced, good or not.' },
          { term: 'From', text: 'The source the actuals were taken from (a signal, a counter, the OT system).' },
          { term: 'Coverage', text: 'The share of the period’s time with measured actuals for this product.' },
          { term: 'Quality', text: 'Complete, partly measured, estimated or missing actuals.' },
        ],
      },
      { heading: 'Sources and findings', text: 'A substitution says which source stood in for another. Each source group opens its segments. Problems (red) need a correction before approval; notes are for information.' },
    ],
  };
}

/** "Actuals adjustments": the sentence that left the card, and who proposes and approves (ruling 20). */
export function adjustmentsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About actuals adjustments',
    sections: [
      { heading: 'What it shows', text: 'Corrections of the measured output; they count once a manager approver approves them.' },
      { heading: 'Who decides', text: 'An engineer proposes one with a reason and evidence (a weighbridge recount, a lab result). A manager approver who is not the author approves it, and the period is recalculated, or rejects it with a reason.' },
    ],
  };
}

/** "Product dispositions": the sentence that left the card, and what the classes mean (ruling 20). */
export function dispositionsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About product dispositions',
    sections: [
      { heading: 'What it shows', text: 'Lab and quality decisions on the lots made in this period; they count once a Quality / Lab approver approves them.' },
      { heading: 'Classes', text: 'Wide-spec grade is good output; downgrade, transition off-grade, scrap and rework are quality losses. Material recovered from rework is recorded from the disposition it recovers and never counts as first-pass good.' },
      { heading: 'Corrections', text: 'A recorded disposition is corrected by a new one; the corrected row stays listed as superseded.' },
    ],
  };
}
