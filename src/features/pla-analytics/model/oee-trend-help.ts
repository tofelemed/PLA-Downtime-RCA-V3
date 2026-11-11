import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import type { OeePolicy } from './analytics-scope';
import { inSentence } from './display';
import { revisionSelectionLabel } from './links';
import { EVENT_EDGES, OEE_FORMULAS, OEE_TERMS, PLAN_LEDGER_NOTE } from './oee-definitions';

/** A card's help on Trends (owner D10): "What it shows" (`info`) and its own parts; the card appends "Data basis". */
export interface TrendCardHelp {
  info: string;
  help: CardHelpContent;
}

const EYEBROW = 'Trends';
const ROWS_ADD_UP = 'Each figure = the summed numerators ÷ the summed denominators of its periods, never an average of periods';

/** The OEE policy in words, without "Operational" or "ISO 22400" (owner 24 Oct 2026, 05-oee ruling 11). */
const POLICY_TEXT: Readonly<Record<OeePolicy, string>> = {
  operational: 'OEE (run time over scheduled time)',
  reconciled: 'Reconciled PLA OEE (from the capacity ledger, only where it holds nothing unaccounted)',
};

const leadsNote = (policy: OeePolicy) => (policy === 'reconciled' ? ` ${PLAN_LEDGER_NOTE}` : '');
const revisions = (approvedOnly: boolean) => `Revisions: ${inSentence(revisionSelectionLabel(approvedOnly))}.`;

/** The OEE over time card (page 4 ruling 5): formulas, meanings, drills, policy and buckets, missing figures. */
export function oeeTrendHelp(policy: OeePolicy, approvedOnly = false): TrendCardHelp {
  const sections: HelpSection[] = [
    { heading: 'How the figures fit together', lines: [...OEE_FORMULAS[policy], 'Each point = the bucket’s summed numerators ÷ its summed denominators, never an average of periods'] },
    { heading: 'Figures', terms: OEE_TERMS[policy] },
    {
      heading: 'Where the figures lead',
      text: `Availability and Performance open the loss events of that part, Quality the periods’ lot dispositions, for the same units, window and revision. ${EVENT_EDGES} The links cover the whole window, not one point: a point’s own periods need its bounds, which the page does not have. OEE has no list of its own: open one of its parts.${leadsNote(policy)}`,
    },
    {
      heading: 'Policy and buckets',
      text: `OEE policy: ${POLICY_TEXT[policy]}. Buckets: the plant’s production days, shifts, weeks from the plant’s week start, or months of the plant calendar. ${revisions(approvedOnly)}`,
    },
    {
      heading: 'When figures are missing',
      text: 'A part with no value reads “Not available” in View values and its line breaks there; nothing is drawn as 0. Days with no calculated period are not drawn on the axis, so the window can look shorter. Periods with no calculation are left out and counted in the warning note.',
    },
  ];
  return {
    info: 'OEE and its three parts for the selected units, one point per production day (or shift, week or month, as chosen in the band). With “Include drafts” the open drafts count and the card says Provisional.',
    help: { eyebrow: EYEBROW, title: 'About the OEE trend', sections },
  };
}

const GROUP_LEADS: Readonly<Record<'unit' | 'product', string>> = {
  unit: `A unit opens its loss events for the same window and revision. ${EVENT_EDGES}`,
  product: 'Product rows have no link: the loss events and the accounting statement have no product filter.',
};

const GROUP_MISSING: Readonly<Record<'unit' | 'product', string>> = {
  unit: 'A row with no figure says why once (“Not available: …”). A row that no approved plan covers says “No approved plan · Plans ↗”. A row the server marks provisional says Provisional.',
  product: '“No product” collects periods with no product recorded; “Unknown product” is a product not found in the plant’s product list. A row with no figure says why once (“Not available: …”). A row the server marks provisional says Provisional.',
};

/** The OEE by unit / by product cards (page 4 rulings 5 and 9): the whole window, one row per unit or product. */
export function oeeGroupHelp(group: 'unit' | 'product', policy: OeePolicy, approvedOnly = false): TrendCardHelp {
  const sections: HelpSection[] = [
    { heading: 'How the figures fit together', lines: [OEE_FORMULAS[policy][0], ROWS_ADD_UP] },
    { heading: 'Figures', terms: OEE_TERMS[policy] },
    { heading: 'Where the figures lead', text: `${GROUP_LEADS[group]}${group === 'unit' ? leadsNote(policy) : ''}` },
    { heading: 'Policy and buckets', text: `OEE policy: ${POLICY_TEXT[policy]}. The whole window, one row per ${group}. ${revisions(approvedOnly)}` },
    { heading: 'When figures are missing', text: GROUP_MISSING[group] },
  ];
  const whole = group === 'unit' ? 'each unit over the whole window' : 'each product made in the window';
  return {
    info: `OEE and its three parts for ${whole}, on the OEE policy chosen in the band.`,
    help: { eyebrow: EYEBROW, title: `About OEE by ${group}`, sections },
  };
}
