import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { periodsHelp, QUEUE_INFO } from './periods-help';

const headings = (help: CardHelpContent) => help.sections.map((section) => section.heading);
const allText = (help: CardHelpContent) => JSON.stringify(help);

describe('Periods help (page 36 ruling 11)', () => {
  it('eyebrow, title and the parts in order', () => {
    const help = periodsHelp({ asOf: '13 Nov 10:42' });
    expect(help.eyebrow).toBe('My work');
    expect(help.title).toBe('About periods waiting for you');
    expect(headings(help)).toEqual(['What it shows', 'Groups', 'To do', 'Due', 'Which periods', 'Where a row leads', 'Elsewhere', 'Data basis']);
  });

  it('the former info sentence word for word', () => {
    expect(QUEUE_INFO).toBe("Periods waiting for you, to prepare, to review, or escalated to your role, earliest due first. Deadlines follow the plant's reconciliation policy.");
    expect(periodsHelp({ asOf: null }).sections[0].text).toBe(QUEUE_INFO);
  });

  it('the groups, the to-do words, the row targets and where other work lives', () => {
    const help = periodsHelp({ asOf: null });
    expect(help.sections[1].terms?.map((term) => term.term)).toEqual(['Overdue', 'Due today', 'Later']);
    expect(help.sections[2].terms?.map((term) => term.term)).toEqual(['Prepare and submit', 'Review and approve', 'Escalated to …', 'Escalated to you']);
    // UI review 36.2: the role is named only for a reader who holds it
    expect(help.sections[2].terms?.[2].text).toContain('which you hold');
    expect(help.sections[2].terms?.[3].text).toContain('Due names the role it reached');
    // owner 13 Dec 2026 (decision 2): every period opens on its Review & close; without a plan on its own page (8 Dec)
    expect(String(help.sections[5].text)).toContain('Every period opens on its Review & close');
    expect(String(help.sections[5].text)).toContain('its own page when no plan covers it');
    // the declared target counts a period (owner D21)
    expect(String(help.sections[4].text)).toContain('an approved plan or declared target');
    expect(String(help.sections[4].text)).not.toContain('a period no plan covers');
    expect(String(help.sections[6].text)).toContain('To approve');
    expect(String(help.sections[6].text)).toContain('Event Hub');
  });

  it('"as of" only when the time is given', () => {
    expect(String(periodsHelp({ asOf: '13 Nov 10:42' }).sections[7].text)).toContain('As of 13 Nov 10:42.');
    expect(allText(periodsHelp({ asOf: null }))).not.toMatch(/as of/i);
  });

  it('no code words, policy versions or role codes', () => {
    const text = allText(periodsHelp({ asOf: '13 Nov 10:42' }));
    expect(text).not.toMatch(/\b(server|slice|bucket|payload|engine|upsert)\b/i);
    expect(text).not.toMatch(/queue key|policy version/i);
    expect(text).not.toMatch(/manager_approver|production_accountant|_/);
  });
});
