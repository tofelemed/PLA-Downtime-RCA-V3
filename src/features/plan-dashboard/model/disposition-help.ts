import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { DISPOSITION_CLASS_LABELS } from '@/features/ux-kit/disposition-labels';

/** The reprocessing box's label: one wording on the form, in its help and in its refusals (page 12 ruling 8). */
export const REMEASURED_LABEL = 'Reprocessed through this unit’s production meter';

/** What each class a lot can be given means for the accounting (SME E3; backend `quality-classes.ts`). */
const CLASS_HELP: Readonly<Record<string, string>> = {
  wide_spec: 'An ordered wide-spec grade: conforming, it counts as good production and is reported apart from the prime grade.',
  downgrade: 'A first-pass defect sold at a lower price: quality loss.',
  transition_off_grade: 'Off-grade made during a grade change: quality loss.',
  scrap: 'A first-pass defect that is not sold: quality loss.',
  rework: 'A first-pass defect sent back for reprocessing: quality loss. Accepted rework is not good output; record it as recovered once it is saleable again.',
};

const classTerms = () => Object.entries(CLASS_HELP).map(([value, text]) => ({ term: DISPOSITION_CLASS_LABELS[value] ?? value, text }));

const FIELD_TERMS = [
  { term: 'Recovered from rework', text: 'Reprocessed material of an approved downgrade, transition off-grade or rework that is saleable again (choose it under Recovers). It is reported as recovered, not credited against the plan, so first-pass good does not change. It is not the statement’s “Verified recovery”.' },
  { term: REMEASURED_LABEL, text: 'The material passed this unit’s meter again, so it is taken out of gross and good production: it is not new output.' },
  { term: 'Quantity', text: 'In the product’s unit; above zero.' },
  { term: 'Produced from, to', text: 'When the lot was made (for a recovery, when it was reprocessed), not when the lab released it. The end is not included. The quantity is shared over the periods the interval overlaps, by time, and the disposition is listed on each of them. It starts as this period’s window.' },
  { term: 'Lab released, Evidence, Note', text: 'Optional: when the lab released its result, the certificate or sample number, and any remark for the approver.' },
];

const DECIDES = 'A Quality / Lab approver who is not you approves or rejects it on the period’s Actuals & quality tab; until then it waits for approval and changes nothing. Once approved, the periods its interval overlaps are recalculated.';
const CORRECTION = ' The approved disposition you correct stays in force until the correction is approved; it then reads “Corrected (superseded)”.';

/**
 * The one help of the "Product disposition" card (owner D10; page 12 ruling 5): what a disposition does, every field
 * and class, who decides, when it is refused and how a declared period takes its actual. The sentence that left the
 * header ("A Quality / Lab approver who is not you approves it") and the label explanations stand here.
 */
export function dispositionHelp({ correction }: { correction: boolean }): CardHelpContent {
  return {
    eyebrow: 'Production period',
    title: 'About product dispositions',
    sections: [
      { heading: 'What it does', text: 'Records what became of a lot, or part of one, made on this unit — or reworked material that is saleable again — for a Quality / Lab approver to decide. Once approved it classifies the measured actuals of the periods its production interval overlaps: first-pass good never includes the defect classes.' },
      { heading: 'Fields', terms: [{ term: 'Product, Lot number', text: 'The product made in this period and the lot as the lab knows it.' }, ...classTerms(), ...FIELD_TERMS] },
      { heading: 'Who decides', text: correction ? DECIDES + CORRECTION : DECIDES },
      { heading: 'When it is refused', text: 'When the interval ends before it starts or in the future; when a recovery names a disposition that is not an approved downgrade, transition off-grade or rework of this unit, uses another unit of measure, starts before it, or exceeds what is left of it; when the disposition being corrected is no longer approved. The message names which.' },
      { heading: 'Declared periods', text: 'On a period accounted on the declared basis, the statement takes actual good production from the day’s production loss event. The measured actuals that a disposition classifies count there only when that event carries no actual.' },
    ],
  };
}
