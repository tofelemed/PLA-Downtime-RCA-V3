import type { RcaOutcomeView } from '@/api/v2/types/rca';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { plural } from '@/features/ux-kit/format/plural';
import { basisSentence } from '@/features/ux-kit/labels/value-basis';
import { REALIZED_SCALING } from '../../model/realized-difference';

/**
 * The one help of the Links and the Outcome cards (page 19 rulings 39 and 41; owner D10): the former ⓘ sentence word for
 * word, then what each target opens, the evidence package frozen at link time and, for the outcome, the server's note,
 * its data basis and how the realised difference reads.
 */
export const LINKS_INFO =
  'Events, approved loss lines, work orders and occurrences this investigation covers. Work orders are referenced by their number; pushing work to the maintenance system is not available yet.';

const OUTCOME_INFO = 'Approved historical loss, claimed avoided loss and realized difference — three separate figures, never added up.';

const EYEBROW = 'Asset reliability';

export const LINKS_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About links',
  sections: [
    { heading: 'What it shows', text: LINKS_INFO },
    {
      heading: 'Targets',
      terms: [
        { term: 'Stop', text: 'Its start; opens the stop in the Event Hub' },
        { term: 'Approved loss line', text: 'Its loss kind, quantity and time; “Cause stop” opens the stop it was booked to. A line booked to no stop is a period line' },
        { term: 'Occurrence', text: 'How many stops it groups; “First stop” opens the first of them' },
        { term: 'Work order', text: 'Its number, as typed when it was linked' },
      ],
    },
    {
      heading: 'Evidence package',
      text: 'Frozen when the link was made: event revisions, cause codes, trend window, recurrence and the approved impact at link time. Its counts are facts of that moment, not live lists. Its value follows the valuation rule in force when the periods were approved; draft and in-review figures are never included.',
    },
    { heading: 'Links stay', text: 'A link cannot be removed; a closed investigation takes no new link.' },
  ],
};

const REALIZED: HelpSection = {
  heading: 'Realized difference',
  text: `For each verified action: what its baseline expected over the verification window, against what was observed. ${REALIZED_SCALING} The words say whether there were fewer or more recurrences (or less or more downtime) than expected, and “As expected” when they match. The badge is the action’s effectiveness verdict.`,
};

const MONEY: HelpSection = { heading: 'Money', text: 'Claimed avoided loss and values only for roles that see money.' };

/** The data basis: how many approved lines, the server's basis sentence, and that the strip's figure is this one. */
function basisOf(impact: RcaOutcomeView['approvedHistoricalLoss']): HelpSection {
  const lines = impact.lines > 0 ? `${plural(impact.lines, 'approved line', 'approved lines')}. ` : 'No approved line yet. ';
  return {
    heading: 'Data basis',
    text: `${lines}${basisSentence(impact.basis)} Approved historical loss is the same figure as “Approved loss” in the strip.`,
  };
}

/**
 * The Outcome help: the server's note when it sends one (it states the rule itself), else the same rule in short; the
 * data basis once the outcome is read; how the realised difference reads; money.
 */
export function outcomeHelp(data: RcaOutcomeView | undefined): CardHelpContent {
  const shows: HelpSection = { heading: 'What it shows', text: data?.note?.trim() || OUTCOME_INFO };
  return {
    eyebrow: EYEBROW,
    title: 'About the outcome',
    sections: data ? [shows, basisOf(data.approvedHistoricalLoss), REALIZED, MONEY] : [shows, REALIZED, MONEY],
  };
}
