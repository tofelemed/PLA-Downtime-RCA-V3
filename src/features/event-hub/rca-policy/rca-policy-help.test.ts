import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { createElement, Fragment, type ReactNode } from 'react';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { ANALYSIS_METHOD_KEYS } from './rca-policy-rules-draft';
import { historyHelp, newVersionHelp, rulesHelp, triggersHelp } from './rca-policy-help';
import { HDPE_V2 } from './rca-policy-test-fixtures';

/** The words of a help part as a reader sees them (texts, lines and terms). */
function wordsOf(section: HelpSection): string {
  const nodes: ReactNode[] = [section.text, ' ', ...(section.lines ?? []), ...(section.terms ?? []).flatMap((term) => [term.term, ' ', term.text, ' '])];
  const { container, unmount } = render(createElement(Fragment, null, ...nodes));
  const text = container.textContent ?? '';
  unmount();
  return text;
}

const all = (content: CardHelpContent) => content.sections.map(wordsOf).join(' ');
const part = (content: CardHelpContent, heading: string) => {
  const section = content.sections.find((entry) => entry.heading === heading);
  if (!section) throw new Error(`no part "${heading}"`);
  return wordsOf(section);
};

const HELPS = [triggersHelp(HDPE_V2, { money: true }), rulesHelp(), newVersionHelp(false), historyHelp()];

describe('page 32: the card helps (ruling 17)', () => {
  it('titles and eyebrow', () => {
    expect(HELPS.map((help) => help.title)).toEqual(['About RCA triggers', 'About investigation rules', 'About a new version', 'About version history']);
    for (const help of HELPS) expect(help.eyebrow).toBe('Daily operations');
  });

  it('triggers: what fires, any one is enough, a Draft under “Open an investigation automatically”, the header sentence moved in', () => {
    const help = triggersHelp(HDPE_V2, { money: true });
    expect(help.sections.map((section) => section.heading)).toEqual(['What it shows', 'How triggers fire', 'The triggers', 'Critical assets', 'Trigger rules', 'Plant and unit versions']);
    const fire = part(help, 'How triggers fire');
    expect(fire).toContain('Any one rule is enough');
    expect(fire).toContain('never changes the event’s own state');
    expect(fire).toContain('With “Open an investigation automatically” it opens a Draft investigation instead');
    expect(part(help, 'Trigger rules')).toContain('“RCA trigger hint” rules in Codes & rules');
    expect(part(help, 'Critical assets')).toContain('× 0.50');
  });

  it('the bad-actor part in page 21’s words', () => {
    const triggers = part(triggersHelp(HDPE_V2, { money: true }), 'The triggers');
    expect(triggers).toContain('cumulative same-mode downtime rule');
    expect(triggers).toContain('counted back over its window from the stop it fires on');
    expect(triggers).toContain('Bad actors shows it per asset');
    expect(triggers).not.toContain('Downtime adding up');
  });

  it('no money trigger in the help of a role without money', () => {
    expect(part(triggersHelp(HDPE_V2, { money: true }), 'The triggers')).toContain('High valued loss');
    expect(part(triggersHelp(HDPE_V2, { money: false }), 'The triggers')).not.toContain('High valued loss');
  });

  it('a new version: in force once a second manager approves it, the carried consequence markers and FMEA priority rules, the plant-wide grant', () => {
    const help = all(newVersionHelp(false));
    expect(help).toContain('Saving sends the new version for approval: it is in force once a second manager approves it');
    expect(help).toContain('Recommendations already made stay as they were');
    expect(help).toContain('The consequence markers and the FMEA priority rules are not on this form; they carry over unchanged from the version in force');
    expect(help).toContain('A version for the whole plant needs a manager approver for the whole plant');
    expect(all(newVersionHelp(true))).toContain('a unit version applies to that unit only');
  });

  it('history: newest first, who and why, opening a version', () => {
    const help = historyHelp();
    expect(part(help, 'What it shows')).toContain('newest first');
    expect(part(help, 'Opening a version')).toContain('Click a row to read the whole version under the table');
  });

  it('no internal words and no method keys', () => {
    const words = HELPS.map(all).join(' ');
    for (const word of ['server', 'slice', 'bucket', 'payload', 'engine', 'upsert']) expect(words.toLowerCase()).not.toContain(word);
    for (const key of ANALYSIS_METHOD_KEYS.filter((key) => key.includes('_'))) expect(words).not.toContain(key);
  });

  it('7.5 (D-P7-4): a not-classified stop counts as unplanned for the length and repeat triggers', () => {
    const triggers = part(triggersHelp(HDPE_V2, { money: true }), 'The triggers');
    expect(triggers).toContain('One unplanned or not-classified stop (all its parts) reaches the length.');
    expect(triggers).toContain('Incidents (unplanned or not-classified stops and failure work orders');
  });
});
