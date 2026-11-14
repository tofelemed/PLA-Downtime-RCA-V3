import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { actionsHelp, casesHelp, myActionsHelp, recommendedHelp } from './list-help';

const headings = (help: CardHelpContent) => help.sections.map((section) => section.heading);
const allText = (help: CardHelpContent) => JSON.stringify(help);
const BANNED = /\b(server|slice|bucket|payload|engine|upsert)\b/i;

/** Page 18 ruling 9: one help per card, with the old ⓘ texts word for word and sentence-case titles. */
describe('help of the RCA list cards', () => {
  it('Investigations: what it shows, the counts, columns, filters, who does what', () => {
    const help = casesHelp();
    expect(help.title).toBe('About investigations');
    expect(help.eyebrow).toBe('RCA analysis');
    expect(headings(help)).toEqual(['What it shows', 'The counts', 'Columns', 'Filters', 'Who does what']);
    expect(help.sections[0].text).toMatch(/^Triggers only recommend an investigation; a person opens and closes it\. /);
    const counts = help.sections[1].terms?.map((term) => term.term);
    expect(counts).toEqual(['All', 'Draft … Closed', 'Overdue', 'Open critical']);
    expect(allText(help)).toContain('Not set');
    expect(allText(help)).toContain('Whole plant');
    expect(allText(help)).toContain('independent manager approver');
  });

  it('Actions: what it shows, filters, where a row leads, who does what', () => {
    const help = actionsHelp();
    expect(help.title).toBe('About actions');
    expect(headings(help)).toEqual(['What it shows', 'Filters', 'Where a row leads', 'Who does what']);
    expect(help.sections[0].text).toBe('Actions of the investigations you can see, earliest due date first; actions without a due date come last.');
    expect(help.sections[1].terms?.map((term) => term.term)).toEqual(['Mine', 'Overdue', 'Effectiveness pending', 'Status']);
  });

  it('Recommended investigations: what it shows, what a row says, the decisions, who decides', () => {
    const help = recommendedHelp();
    expect(help.title).toBe('About recommended investigations');
    expect(headings(help)).toEqual(['What it shows', 'What a row says', 'The decisions', 'Who decides']);
    expect(help.sections[0].text).toBe('Stops where an RCA trigger fired and no investigation is linked yet. Triggers only recommend; a person decides.');
    expect(help.sections[2].terms?.map((term) => term.term)).toEqual(['Create investigation', 'Link to existing', 'Dismiss', 'Open investigation']);
  });

  it('My RCA actions: the operator description word for word, the statuses, then where a row leads', () => {
    const help = myActionsHelp();
    expect(help.title).toBe('About my RCA actions');
    expect(help.eyebrow).toBe('My RCA actions');
    expect(headings(help)).toEqual(['What it shows', 'Status', 'Where a row leads']);
    expect(help.sections[0].text).toBe(
      'Corrective and preventive actions you own. Open the investigation to record progress and completion evidence; someone else checks the evidence and marks the action done.',
    );
    expect(help.sections[2].text).toBe('To its investigation’s Recommendations & actions.');
  });

  it('My RCA actions on My work (page 36 ruling 13): the eyebrow is the caller’s, the parts the same', () => {
    const help = myActionsHelp({ eyebrow: 'My work' });
    expect(help.eyebrow).toBe('My work');
    expect(headings(help)).toEqual(['What it shows', 'Status', 'Where a row leads']);
  });

  it('titles are sentence case and no help names a model word', () => {
    for (const help of [casesHelp(), actionsHelp(), recommendedHelp(), myActionsHelp(), myActionsHelp({ eyebrow: 'My work' })]) {
      expect(help.title).toMatch(/^About [a-z]/);
      expect(allText(help)).not.toMatch(BANNED);
    }
  });
});
