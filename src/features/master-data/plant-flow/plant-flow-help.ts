import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';

const EYEBROW = 'Plant flow';

/** Today's ⓘ of the Routes card, word for word (page 48 ruling 23). */
const ROUTES_INFO =
  "Which unit feeds which and the buffers between them: a stop upstream uses the buffer's cover before it costs the unit downstream. Another user approves a draft route.";

const HOW_A_STOP_TRAVELS: HelpSection = {
  heading: 'How a stop travels',
  lines: [
    'Cover = usable inventory ÷ downstream draw per hour',
    'Example: 100 t at 20 t/h covers 5 h, so a 7 h upstream stop starves the downstream unit for 2 h.',
  ],
  text: 'Only the time beyond the cover starves the downstream unit. It is recorded as an external availability loss of that unit, caused by the upstream stop, and ends when the upstream stop ends.',
};

const COLUMNS: HelpSection = {
  heading: 'Columns',
  terms: [
    { term: 'Route', text: 'The supplying unit → the supplied unit, with the route’s notes under it.' },
    {
      term: 'Role',
      text: 'Required feed: losing it stops the unit. Feed with a share: a partial supplier; the unit stops only when the out shares add up to 1, below that it runs slower. Alternate: with alternate routes the unit starves only while every alternate’s upstream unit is stopped too. An upstream slowdown passes on in proportion: there is no yield factor.',
    },
    { term: 'Buffer', text: 'The buffer between the units, “Buffer” when it has no name, or “Direct (no buffer)”; its lowest and highest operating levels under it.' },
    {
      term: 'Usable inventory',
      text: 'A level recorded within 24 h before the stop, minus the lowest level, replaces it; else this configured value; “Not set” means the highest − lowest level applies. No buffer means immediate starvation.',
    },
    { term: 'Downstream draw / h', text: 'What the downstream unit takes from the buffer per hour. The refill rate under it is how fast the buffer fills again while supply runs; without one, each upstream stop gets the full cover.' },
    { term: 'Effective', text: 'From when the version applies, and until when; on the plant clock.' },
    { term: 'State', text: 'Draft, Approved or Retired. A retired route is kept as history.' },
  ],
};

const ACCOUNTING: HelpSection = {
  heading: 'Where routes count',
  terms: [
    { term: 'Declared units', text: 'A unit whose losses are declared adds no loss lines from stops, so routes change nothing in its accounting.' },
    { term: 'The plant’s loss', text: 'Each stop counts once, where it reaches the plant’s last units.' },
  ],
};

const APPROVAL: HelpSection = {
  heading: 'Approval',
  text: 'A draft is approved by a manager approver other than its author, with both units in their scope, in My work › To approve (“Review and decide”). Approving may close the approved predecessor at the new start. A route may not close a loop. Retiring is final and keeps the route as history.',
};

/** The one help of the Routes card (ruling 23). */
export function routesHelp(): CardHelpContent {
  const shows: HelpSection = { heading: 'What it shows', text: `${ROUTES_INFO} Every version, oldest effective first, 20 per page.` };
  return { eyebrow: EYEBROW, title: 'About plant flow routes', sections: [shows, HOW_A_STOP_TRAVELS, COLUMNS, ACCOUNTING, APPROVAL] };
}

/** The one help of the Buffer levels card (ruling 23): today's ⓘ, the source words, who records. */
export function levelsHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About buffer levels',
    sections: [
      { heading: 'What it shows', text: 'Recorded buffer levels, newest first. A level read within 24 h before an upstream stop replaces the configured usable inventory.' },
      {
        heading: 'Source',
        terms: [
          { term: 'Manual', text: 'Typed in here.' },
          { term: 'Signal', text: 'Read from a plant signal.' },
          { term: 'Import', text: 'Brought in from a file.' },
        ],
      },
      { heading: 'Who records levels', text: 'Production engineers, production accountants and manager approvers. A level needs an approved route with a buffer.' },
    ],
  };
}
