import type { CardHelpContent } from '@/features/ux-kit/card-help';
import type { FieldVocabulary } from '@/features/ux-kit/errors/field-vocabulary';

/** The form's labels for the fields a refusal names (page 31 ruling 19: the shared alert reads them). */
export const EVENT_FORM_FIELDS: FieldVocabulary = {
  unitId: { label: 'Unit' },
  startTime: { label: 'Start' },
  endTime: { label: 'End' },
  durationSeconds: { label: 'Duration' },
  reasonCodeId: { label: 'Reason code' },
  assetId: { label: 'Asset' },
  physicalType: { label: 'Type' },
  scheduleClass: { label: 'Schedule class' },
  oeeComponent: { label: 'OEE component' },
  impactMode: { label: 'Impact on production' },
  quantity: { label: 'Quantity' },
  quantityUom: { label: 'Quantity unit' },
  description: { label: 'Description' },
};

/** The parts after Times, which do not depend on the plant. */
const LATER_PARTS: CardHelpContent['sections'] = [
  {
    heading: 'Coding',
    text: 'The reason code is the attribution: the figures and the Pareto roll up by it. "Investigation pending" says no specific reason is known yet. The coding note tells the reader what happened and never replaces the code. On a stop that is already recorded, production engineers, reliability engineers and manager approvers can split it across several reasons. A verified stop loses its verification when its coding, class, impact, origin or times change, and its validation when its failure detail changes.',
  },
  {
    heading: 'Classification and impact',
    text: 'Left at "from the reason code", the schedule class and OEE component follow the reason. "Reduces output" is a rate loss, shown as equivalent downtime and never as stopped time. "No production impact" is an equipment event without lost production, for example when a standby took over.',
  },
  { heading: 'Origin', text: 'The unit or asset that caused the stop, for example a reactor trip that starved the extruder. The stop stays in this unit’s availability; code it External.' },
  {
    heading: 'Failure detail',
    text: 'Severity decides whether the stop is a failure in MTBF: Critical and Degraded count, Incipient does not. The other fields follow the plant’s failure dictionary when it has one.',
  },
  { heading: 'Source fields', text: 'Fields a source delivers are locked. "Override…" unlocks one; your value is then recorded as an override of the source value.' },
  {
    heading: 'Drafts and leaving',
    text: 'What you type is kept as a draft in this browser until you save or discard it; a new event’s draft is kept for 12 hours. Leaving with typed changes asks first. "Keep draft and close" leaves without asking.',
  },
  {
    heading: 'Impacted periods',
    text: 'The production periods of the unit that overlap the times you typed (an open end runs to now). Saving asks their accounting to be recalculated: a draft period is recalculated, a period in review goes back to review, and an approved period keeps its figures and gets a change proposal if they change.',
  },
  {
    heading: 'Saving',
    text: 'A new event opens its event page. A change sends only the fields you changed; if someone else changed the event meanwhile, you review the differences first.',
  },
];

/** "About recording an event" (page 31 ruling 29), under the page's eyebrow "Event" (page 30's choice). */
export function eventFormHelp({ zone }: { zone: string }): CardHelpContent {
  return {
    eyebrow: 'Event',
    title: 'About recording an event',
    sections: [
      {
        heading: 'What this form records',
        text: 'One stop or other production event of one unit: when it happened, why, what it did to production and, for a stop, the failure detail. Operators, production engineers, reliability engineers and manager approvers record and change events.',
      },
      {
        heading: 'Times',
        text: `On the plant clock (${zone}). Give the end as a time or as a duration from the start; an empty end means the stop is still going on. Times cannot lie in the future. An event from a source keeps the source’s start, end and duration.`,
      },
      ...LATER_PARTS,
    ],
  };
}
