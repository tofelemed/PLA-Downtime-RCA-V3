import { createElement, Fragment } from 'react';
import type { BadActorReportView } from '@/api/v2/types/bad-actors';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { basisSentence, valueBasisLabel } from '@/features/ux-kit/labels/value-basis';
import { toDigits, type DigitSystem } from '@/lib/dates';

const WHAT_IT_SHOWS: HelpSection = {
  heading: 'What it shows',
  text: 'The assets (or each asset’s failure modes) with the most approved lost quantity, approved value or incidents over the review window, largest first, with each asset’s bad-actor trigger and investigation. The window is the RCA policy’s rolling window ending at the end of the review month.',
};

const TRIGGER: HelpSection = {
  heading: 'Bad-actor trigger',
  text:
    'The cumulative same-mode downtime rule of the RCA policy. “Triggered” means it fired on a stop of this asset that started in the window, on the date shown; it recommends an investigation, or opens a Draft one when the RCA trigger settings say so. “Over the limit” means the figure has reached the limit and the rule has not fired on a stop of the window. ' +
    'The figure under the badge is the asset’s largest same-mode unplanned downtime in the review window as the events stand now. The rule counted its own window back from the stop it fired on, as the events stood then (an open stop up to that moment), so after a firing the figure can read below the limit: the rule’s days reach back before the review window, and stops may have been recoded, closed shorter or retracted since.',
};

const LEADS: HelpSection = {
  heading: 'Where the rows lead',
  terms: [
    { term: 'An asset', text: 'Event Hub: the asset’s unplanned stops of the review window. It lists stops overlapping the window and no work orders, so its count can differ from Incidents.' },
    { term: 'Quantity and value', text: 'No list of their own: approved loss lines are not listed by asset. Open the asset’s stops; each stop’s event page shows its attributed losses.' },
    { term: 'Investigation linked', text: 'The investigation the firing created or was linked to.' },
    { term: 'Investigation recommended', text: 'RCA analysis › Recommended, where the recommendation is created into an investigation, linked to an open one or dismissed. The list holds every open recommendation, not only this asset’s.' },
    { term: 'Start investigation', text: 'A new investigation prefilled with the asset and its failure mode; investigation writers only.' },
  ],
};

const PAGE_15: HelpSection = {
  heading: 'Downtime › Causes & Pareto › Assets',
  text: 'That view ranks allocated stop time of every schedule class in its own window, drafts included. This review ranks approved loss and unplanned incidents over the RCA policy’s window. The same asset shows different figures on the two pages.',
};

const WHEN_MISSING: HelpSection = {
  heading: 'When figures are missing',
  terms: [
    { term: 'Totals are incomplete', text: 'Periods of the window whose loss is not included: not approved yet, or no approved plan or declared target covers them.' },
    { term: 'Not valued', text: 'No approved price or exchange rate applies to the asset’s lines; never shown as 0.' },
    { term: 'No approved value', text: 'The asset has no approved loss line to value.' },
    { term: 'No approved loss or stops in this window', text: 'No asset has approved loss or an incident in the window.' },
  ],
};

const withUnit = (name: string, unit: string | null) => (unit ? `${name} (${unit})` : name);

function fitOf(report: BadActorReportView): HelpSection {
  const unit = report.uom ? `in ${report.uom}, the unit` : 'in the unit';
  return {
    heading: 'How the figures fit together',
    lines: [
      'Approved lost quantity and value: approved plan loss lines of approved periods starting in the window, attributed to the asset (and failure mode) of their cause event. On a computed plant the cause event is a stop; on a declared plant it is the production loss event the OT system declares.',
      'Periods not approved yet, and periods no approved plan or declared target covers, add nothing; the note above the table counts them.',
      'Incidents and unplanned downtime come from the events as they stand now: unplanned stops and failure work orders starting in the window, a repeat incident counted once; downtime is each unplanned stop’s own time, not shared with overlapping stops, counted to the window’s end while a stop is open. Micro-stops are not separated in this count.',
      `Quantity is ranked ${unit} with the most approved loss; lines in other units are not shown here.`,
      `The list is the top ${report.limit}, not every asset, so it has no total. The order and every figure come as calculated; the page adds nothing.`,
    ],
  };
}

function figuresOf(report: BadActorReportView): HelpSection {
  return {
    heading: 'Figures',
    terms: [
      { term: withUnit('Approved lost quantity', report.uom), text: 'Approved loss lines of the asset; “—” when it has none.' },
      {
        term: withUnit('Approved value', report.currency),
        text: 'The same lines in one valuation view (see Data basis); “Not valued” when no approved price applies, never 0; “partly valued” when some lines are; “provisional exchange rate” until the final rate is approved.',
      },
      { term: 'Incidents', text: 'Unplanned stops and failure work orders starting in the window; a repeat incident counts once.' },
      { term: 'Unplanned downtime', text: 'Each unplanned stop’s own time in the window.' },
      { term: 'Bad-actor trigger', text: 'Triggered · Over the limit · Below the limit · Trigger off, with the asset’s largest same-mode unplanned downtime in the window against the policy’s limit (multiplied by the critical-asset factor of the RCA trigger settings for a critical asset) and, once it fired, when.' },
      { term: 'Investigation', text: 'Investigation linked (opens it) · Investigation recommended (opens the open recommendations) · Start investigation.' },
    ],
  };
}

/** Where the value view comes from (ruling 21.10, pla-sme M4). */
const VIEW_NOTES: Readonly<Record<string, string>> = {
  approved_snapshot: 'the view frozen when the periods were approved',
  policy_default: 'the policy default',
};

export interface BadActorHelpInput {
  report: BadActorReportView;
  /** the review window in the plant's short form ("2 Sep – 30 Nov 2026") */
  windowText: string;
  digits?: DigitSystem;
}

/** The former ⓘ word for word (test ids kept), the view's source added, then the basis sentence as sent. */
function dataBasisOf({ report, windowText, digits }: BadActorHelpInput): HelpSection {
  const view = valueBasisLabel(report.view, report.viewSource ? VIEW_NOTES[report.viewSource] : undefined);
  const window = `Rolling ${toDigits(String(report.windowDays), digits)} days: ${windowText} (both included). ${view}.`;
  return {
    heading: 'Data basis',
    text: createElement(
      Fragment,
      null,
      'Approved figures only. ',
      createElement('span', { 'data-testid': 'bad-actor-window' }, window),
      ' ',
      createElement('span', { 'data-testid': 'bad-actor-basis' }, basisSentence(report.basis)),
    ),
  };
}

/**
 * The one help of Top bad actors (rulings S14, 21.8–21.11): what the list is, how its figures are built (the declared
 * cause event, incidents, unshared downtime), the trigger as two facts, where each row leads and why quantity and value
 * do not, how it differs from Downtime › Assets, the missing-data words and the data basis.
 */
export function badActorHelp(input: BadActorHelpInput): CardHelpContent {
  const { report } = input;
  return {
    eyebrow: 'Asset reliability',
    title: 'About top bad actors',
    sections: [WHAT_IT_SHOWS, fitOf(report), figuresOf(report), TRIGGER, LEADS, PAGE_15, WHEN_MISSING, dataBasisOf(input)],
  };
}
