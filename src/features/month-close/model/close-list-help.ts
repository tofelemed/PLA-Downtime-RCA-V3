import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { helpOf } from './close-help';

/** The "?" of the month close's list tabs (owner decision 1, 13 Dec 2026): the rule only, where one matters. */
const ruleOf = (title: string, text: string): CardHelpContent => helpOf(title, [{ heading: 'Rule', text }]);

export function periodsHelp(): CardHelpContent {
  return ruleOf('About periods not approved', 'Declared target missing: OT has not stated the target of a declared period, so it cannot be approved and holds the close.');
}

export function daysHelp(): CardHelpContent {
  return ruleOf('About days not certified', 'A manager certifies a day on its period’s Review & close page.');
}

export function uncoveredHelp(): CardHelpContent {
  return ruleOf('About days without a plan or target', 'An ended day whose periods have no approved plan or declared target is not part of the close until one covers it.');
}
