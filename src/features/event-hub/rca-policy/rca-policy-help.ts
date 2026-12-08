import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import type { DigitSystem } from '@/lib/dates';
import type { RcaPolicyVersion } from './rca-policy-api';

const EYEBROW = 'Daily operations';

const WHAT_TRIGGERS_SHOW: HelpSection = {
  heading: 'What it shows',
  text: 'When a stop or failure calls for a root cause analysis in this plant or unit: the rules in force now. They are this plant’s settings, not a standard.',
};

const HOW_TRIGGERS_FIRE: HelpSection = {
  heading: 'How triggers fire',
  text:
    'Any one rule is enough. A trigger recommends an investigation on the event; it never changes the event’s own state. With “Open an investigation automatically” it opens a Draft investigation instead. ' +
    'Advisory events only ever recommend. A repeat of a problem that already has an open investigation is added to that investigation. Rules on an open stop fire as provisional and are confirmed when it ends.',
};

const TRIGGER_TERMS: readonly HelpTerm[] = [
  { term: 'Long unplanned stop', text: 'One unplanned or not-classified stop (all its parts) reaches the length.' },
  { term: 'Large lost quantity', text: 'The approved lost quantity of one stop reaches the share of the unit’s daily plan.' },
  { term: 'Same failure repeating', text: 'Incidents (unplanned or not-classified stops and failure work orders, a repeat counted once) of the same asset and failure mode within the days.' },
  {
    term: 'Bad-actor trigger',
    text: 'The cumulative same-mode downtime rule: the unplanned downtime of one asset and failure mode, counted back over its window from the stop it fires on, reaches the limit. Bad actors shows it per asset.',
  },
];

const MONEY_TERM: HelpTerm = { term: 'High valued loss', text: 'The approved value of one stop reaches the money limit.' };
const CONSEQUENCE_TERM: HelpTerm = { term: 'Safety or critical consequence', text: 'An event marked so, whatever its loss.' };

const TRIGGER_RULES: HelpSection = {
  heading: 'Trigger rules',
  text: 'Extra rule-based triggers are “RCA trigger hint” rules in Codes & rules; they fire beside these.',
};

const VERSIONS: HelpSection = {
  heading: 'Plant and unit versions',
  text: 'A unit without a version of its own follows the plant-wide version. Every change is a new version, in force once a second manager approves it.',
};

function criticalOf(policy: RcaPolicyVersion, money: boolean, digits?: DigitSystem): HelpSection {
  const factor = formatDecimal(String(policy.criticalAssets.thresholdFactor), 2, digits);
  const unscaled = money ? 'Repeats and the money limit are not scaled.' : 'Repeats are not scaled.';
  return {
    heading: 'Critical assets',
    text: `For assets with a listed criticality, the stop, quantity and bad-actor limits are multiplied by the factor (× ${factor} in this version). ${unscaled}`,
  };
}

/** About RCA triggers (ruling 17): what fires and how, each trigger in one line, critical assets, rule triggers, versions. */
export function triggersHelp(policy: RcaPolicyVersion, { money, digits }: { money: boolean; digits?: DigitSystem }): CardHelpContent {
  const terms = [...TRIGGER_TERMS, ...(money ? [MONEY_TERM] : []), CONSEQUENCE_TERM];
  return {
    eyebrow: EYEBROW,
    title: 'About RCA triggers',
    sections: [WHAT_TRIGGERS_SHOW, HOW_TRIGGERS_FIRE, { heading: 'The triggers', terms }, criticalOf(policy, money, digits), TRIGGER_RULES, VERSIONS],
  };
}

/** About investigation rules (ruling 17): what each rule decides — acceptance and verdicts. */
export function rulesHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About investigation rules',
    sections: [
      { heading: 'What it shows', text: 'The rules every investigation of this plant or unit meets, in the version in force.' },
      {
        heading: 'Effectiveness',
        text: 'How an action’s effect is judged once it is done: the same-mode incident rate per run hour after the action against the baseline before it. The verdict is Effective, Not effective or Not enough evidence yet; it needs the minimum run hours and the state-data coverage. In the classes named under “Any repeat is not effective for”, one repeat makes it Not effective. The criteria are frozen into each action when its check is planned.',
      },
      {
        heading: 'FMEA',
        text: 'When an FMEA is used: the rating that needs an action, the severity always reviewed, and the priority rules that rank its lines. The priority rules are this plant’s values, not a published table.',
      },
      { heading: '5-Why', text: 'The levels given as guidance, the minimum that blocks acceptance, evidence on every level, and the phrases never accepted alone as a root cause.' },
      { heading: 'Methods by consequence', text: 'Accepting an investigation needs at least one method of each group for its consequence class, and at least the team size. A class without its own row uses the default.' },
    ],
  };
}

/** About a new version (ruling 17): what saving does, its scope, what carries over, the fields. */
export function newVersionHelp(unitScoped: boolean): CardHelpContent {
  const scope = unitScoped
    ? 'This version is for the chosen unit: a unit version applies to that unit only, and the plant-wide version stays for every other unit.'
    : 'A version for the whole plant applies to every unit without a version of its own; a unit version applies to that unit only.';
  return {
    eyebrow: EYEBROW,
    title: 'About a new version',
    sections: [
      { heading: 'What saving does', text: 'Saving sends the new version for approval: it is in force once a second manager approves it (a SuperAdmin may approve its own), for new events and for events still running. Recommendations already made stay as they were. The previous version then moves to the history.' },
      { heading: 'Scope', text: `${scope} A version for the whole plant needs a manager approver for the whole plant.` },
      { heading: 'What carries over', text: 'The consequence markers and the FMEA priority rules are not on this form; they carry over unchanged from the version in force.' },
      { heading: 'Fields', text: 'Each field says what it sets; empty switches an optional trigger off. A value out of range is marked, and saving waits until it is corrected.' },
    ],
  };
}

/** About version history (ruling 17, Ask 3). */
export function historyHelp(): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    title: 'About version history',
    sections: [
      { heading: 'What it shows', text: 'Every version of this scope, newest first, with its triggers, when it was in force, who set it and why. Version 1 is the built-in default.' },
      { heading: 'Opening a version', text: 'Click a row to read the whole version under the table: the rules a recommendation or an action’s baseline that names this version was made under.' },
    ],
  };
}
