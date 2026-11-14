import type { RuleKind } from '@/api/v2/types/rules';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { RULE_KIND_LABELS } from '@/features/ux-kit/labels/admin-labels';

/** The activation rule, today's ⓘ sentence of the Rules card and of New rule, word for word (page 50 ruling 9). */
export const RULES_INFO = 'A rule is saved as a draft and applies only after a second person activates it. Every change is kept as a version.';

/** The simulation's closing sentence, word for word. */
export const SIMULATION_INFO = 'The simulation was recorded. It shows the rule on its own: on new events, user choices and reason-code defaults still come first.';

/** What each kind does, in the rule catalog's words made plain; two kinds say that nothing applies them (Ask 50.4). */
export const RULE_KIND_EFFECT: Readonly<Record<RuleKind, string>> = {
  coding_default: 'On a new event, fills the schedule class, OEE component and impact code that the person and the reason code left open.',
  rca_trigger_hint: 'Flags an event; an active hint makes the RCA trigger settings recommend an investigation. A person decides.',
  status_derivation: 'Stored, checked and simulated. Not applied yet: nothing reads it.',
  validation: 'Stored, checked and simulated. Not applied yet: nothing reads it.',
};

const KIND_ORDER: readonly RuleKind[] = ['coding_default', 'rca_trigger_hint', 'status_derivation', 'validation'];

const KINDS: HelpSection = {
  heading: 'Kinds',
  terms: KIND_ORDER.map((kind) => ({ term: RULE_KIND_LABELS[kind], text: RULE_KIND_EFFECT[kind] })),
};

const WHERE_THEY_SIT: HelpSection = {
  heading: 'Where rules sit',
  text: "On a new event a stated value wins, then the reason code's default, then active Coding default rules in priority order (lower first), then the event type's default. A rule's own condition on a stop's length is not the micro-stop threshold, which is set in Production rules.",
};

/** "About the rule list": what it shows, the activation sentence, the kinds, priority and states, where rules sit. */
export function ruleListHelp(): CardHelpContent {
  return {
    eyebrow: 'Configuration',
    title: 'About the rule list',
    sections: [
      { heading: 'What it shows', text: "The plant's rules, 20 per page, filtered by state and kind. A row opens the rule." },
      { heading: 'How a rule takes effect', text: RULES_INFO },
      KINDS,
      {
        heading: 'Priority and states',
        text: 'Lower priority runs first. Draft: never activated. Active: a version is in force; "Draft waiting" when a newer draft waits for a second person. Retired: no longer applied, versions kept.',
      },
      WHERE_THEY_SIT,
    ],
  };
}

/** "About this rule" on the Builder card (eyebrow "Rule"; New rule keeps the activation sentence here). */
export function ruleDefinitionHelp(): CardHelpContent {
  return {
    eyebrow: 'Rule',
    title: 'About this rule',
    sections: [
      { heading: 'What it shows', text: 'The draft waiting for a second person, or the version in force. Conditions are checked live; the field errors stand on their rows.' },
      {
        heading: 'How it takes effect',
        text: `${RULES_INFO} Activation, restore and retirement are done by manager approvers; the draft's author cannot activate it. Restoring an earlier version and retiring a rule take effect at once; who did it and why is kept in the history.`,
      },
      KINDS,
      WHERE_THEY_SIT,
    ],
  };
}

/** "About the simulation": what a run does and the result's closing sentence. */
export function simulationHelp(): CardHelpContent {
  return {
    eyebrow: 'Rule',
    title: 'About the simulation',
    sections: [
      { heading: 'What it does', text: 'Runs the draft, or a version you choose, over the stored events of the window and the unit, and records the run. Nothing is stored on the events.' },
      { heading: 'The result', text: 'How many events were evaluated, matched and would change, each field before and after, the flags raised and sample events; a sample opens its event.' },
      { heading: 'On its own', text: SIMULATION_INFO },
    ],
  };
}

/** "About the version history" of a rule: who drafted and who activated each version, and why. */
export function ruleVersionsHelp(): CardHelpContent {
  return {
    eyebrow: 'Rule',
    title: 'About the version history',
    sections: [
      { heading: 'What it shows', text: 'Every approved version, newest first, with what changed against the version before.' },
      { heading: 'Who and why', text: 'Who drafted the version and who activated or restored it, and the reason they gave ("Not stated" when none was given).' },
      { heading: 'Restore', text: "Restoring makes an earlier definition a new version in force from now on; the current version stays in the history." },
    ],
  };
}
