import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** "About going live" (7.8, R9): what the gate checks and what marking a unit live changes. */
export function goLiveHelp(): CardHelpContent {
  return {
    eyebrow: 'Configuration',
    title: 'About going live',
    sections: [
      { heading: 'What it checks', text: 'The unit, its equipment, reason codes, stop policy, calendar, approved profile and rates, MQTT connection and message types, gateway code mapping, output source, valuation policy and rates, plant rules and PLA cadence, over the next 31 days for each product of its approved profiles. A computed unit also needs its signals and state mapping.' },
      { heading: 'When it passes', text: 'No gate check is missing or needs attention. The server runs the same checks again when the unit is marked live.' },
      { heading: 'Who marks it live', text: 'A plant administrator or a manager approver. The time, the person and the checks are kept.' },
      { heading: 'Live before the gate', text: 'A unit already accounting before the go-live gate existed is live without these checks; its current failing checks are still listed.' },
    ],
  };
}
