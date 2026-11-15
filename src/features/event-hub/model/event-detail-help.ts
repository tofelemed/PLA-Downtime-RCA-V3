import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { viewLabel, type EventView } from './event-views';

/** Every card help of the event page reads under the page's name (cross-page ruling C-1, page 30 ruling 8). */
const EYEBROW = 'Event';

/** Which operation kinds count towards the active repair time (moved from the Repair view's ⓘ, word for word). */
export const ACTIVE_REPAIR_INFO = 'Diagnosis, repair and test operations count as active repair. “Other (not counted)” is the only operation kind left out of it.';

const help = (title: string, sections: readonly HelpSection[]): CardHelpContent => ({ eyebrow: EYEBROW, title, sections });

/** "About the event" (page 30 ruling 10). */
export function eventHelp(): CardHelpContent {
  return help('About the event', [
    {
      heading: 'What it shows',
      text: 'What the event is and how it is classified: its reason, schedule class, OEE component, family, severities, source, description and coding note. The band above states its kind, time, unit, asset and duration.',
    },
    {
      heading: 'Kind and family',
      text: 'The kind (stop, slowdown, quality loss, production loss…) decides how the event counts; the family is its older grouping (production loss, IOW, safe operating limit, APM, failure work order).',
    },
    { heading: 'Classification', text: 'A reason code proposes the schedule class, OEE component and impact; a value set on the event wins.' },
    { heading: 'Source', text: 'A source owns the values it delivers (start, end, asset): change them on the edit page with "Override…"; the change is recorded as an override.' },
    {
      heading: 'Who can change it',
      text: 'Operators, production engineers, reliability engineers and manager approvers edit, code, split and close; only engineers and manager approvers split it across several reasons. A replaced or retracted event takes no change.',
    },
  ]);
}

/** "About coding verification" (page 30 ruling 16). */
export function verificationHelp(): CardHelpContent {
  return help('About coding verification', [
    { heading: 'What it shows', text: 'Who coded the stop, who verified the coding and who validated the failure detail, and when.' },
    {
      heading: 'Who may',
      text: 'A manager approver or production engineer of the unit verifies the coding, never the person who entered it; a reliability engineer validates the failure detail once the coding is verified.',
    },
    { heading: 'When it clears', text: 'Any later change of the coding clears the verification.' },
    { heading: 'What it does not do', text: 'Verification never blocks recording or coding. The period page shows how many stops are verified; it does not gate submission.' },
  ]);
}

/** "About attributed losses" (page 30 rulings 20, 21). */
export function attributedHelp({ declared }: { declared: boolean }): CardHelpContent {
  const sections: HelpSection[] = [
    { heading: 'What it shows', text: 'Loss lines of the periods this event touched, as accounted: the quantity per loss kind and unit, and its value in the display currency.' },
    { heading: 'Approved and provisional', text: 'Approved: the lines of the period’s published revision. Provisional: an open revision’s proposals.' },
    {
      heading: 'Value',
      text: 'In USD by default (IRR on the switch); "Not valued" says why a line has no value, and a zero value says why it is zero ("no lost sale" when demand was not constrained); the value basis is the plant’s valuation view. Lines are never added up here. When the event touched more periods than are listed, a note says so.',
    },
  ];
  if (declared) sections.push({ heading: 'On a declared plant', text: 'Stops create no loss lines: the day’s loss is declared by the OT system and split by reason.' });
  return help('About attributed losses', sections);
}

/** "About periods this event touches" (page 30 ruling 23). */
export function periodsHelp(): CardHelpContent {
  return help('About periods this event touches', [
    { heading: 'What it shows', text: 'Every production period the event overlaps, with its accounting workflow.' },
    { heading: 'Before you edit', text: 'Saving a change on the edit page recalculates these periods.' },
    { heading: 'No plan', text: '"No approved plan covers this period" opens the plans.' },
  ]);
}

const VIEW_TEXT: Readonly<Record<EventView, string>> = {
  details: '"In use" is the event as it is now; "From the source" is what the source last delivered. The History view lists the values recorded at each revision.',
  conflicts: 'Decisions owed between a value someone changed and what the source now sends.',
  evidence: 'Every delivery from the source as received, and whether the event was split or merged.',
  history: 'Every revision (who changed what, and why) and every coding, newest first.',
  repair: `${ACTIVE_REPAIR_INFO} Active repair feeds "Mean active repair time (MTTR)" on Reliability.`,
  related: 'Other records of the same stop (merged or suggested), and the repeat-stop incident it belongs to (counted once in MTBF).',
};

/** The help of one detail view (page 30 ruling 25); a manual event's Values say there are no source values. */
export function viewHelp(view: EventView, { manual = false }: { manual?: boolean } = {}): CardHelpContent {
  const sections: HelpSection[] = [{ heading: 'What it shows', text: VIEW_TEXT[view] }];
  if (view === 'details' && manual) sections.push({ heading: 'Entered manually', text: 'Entered manually: no source values.' });
  if (view === 'details') sections.push({ heading: 'Not recorded', text: 'Fields empty on both sides are named in one line under the table.' });
  return help(`About ${viewLabel(view).toLowerCase()}`, sections);
}
