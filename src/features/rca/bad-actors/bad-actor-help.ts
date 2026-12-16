import { createElement, Fragment } from 'react';
import type { BadActorReportView } from '@/api/v2/types/bad-actors';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { basisSentence, valueBasisLabel } from '@/features/ux-kit/labels/value-basis';
import { toDigits, type DigitSystem } from '@/lib/dates';

/** How the ranking is built: the rule in a few lines (owner 16 Dec 2026: "?" only for a formula, a ranking rule or the data basis). */
function rankingOf(report: BadActorReportView): HelpSection {
  const unit = report.uom ? ` Quantity in ${report.uom}, the unit with the most approved loss.` : '';
  return {
    heading: 'How assets are ranked',
    lines: [
      `Largest first by the chosen measure over the window; the top ${report.limit} only, so no total.${unit}`,
      'Incidents = unplanned stops + failure work orders starting in the window, a repeat incident once. Unplanned downtime = each unplanned stop’s time inside the window.',
    ],
  };
}

const TRIGGER: HelpSection = {
  heading: 'Bad-actor trigger',
  text: 'Fires when the asset’s same-mode unplanned downtime reaches the RCA policy limit × the critical-asset factor (critical assets only). The figure on hover is today’s, so after a firing it can read below the limit.',
};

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

/** The window, the value view with its source, then the basis sentence as sent (test ids kept). */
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

/** The one "?" of Bad actors: how the ranking is built, the trigger rule and the data basis. */
export function badActorHelp(input: BadActorHelpInput): CardHelpContent {
  return {
    eyebrow: 'Reliability',
    title: 'About bad actors',
    sections: [rankingOf(input.report), TRIGGER, dataBasisOf(input)],
  };
}
