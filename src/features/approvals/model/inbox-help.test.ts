import { describe, expect, it } from 'vitest';
import { inboxHelp } from './inbox-help';

const textOf = (help: ReturnType<typeof inboxHelp>) => help.sections.map((section) => `${section.heading} ${String(section.text)}`).join(' ');

describe('inboxHelp (page 41 ruling 16)', () => {
  it('has its parts in order, under the page’s name', () => {
    const help = inboxHelp({ asOf: '13 Nov 10:42' });
    expect(help.eyebrow).toBe('Pending approvals');
    expect(help.title).toBe('About pending approvals');
    expect(help.sections.map((section) => section.heading)).toEqual([
      'What it shows', 'Only what I can decide', 'Who sees what', 'Deciding in the list', 'Where a row leads', 'Elsewhere', 'Data basis',
    ]);
    expect(textOf(help)).toContain('As of 13 Nov 10:42');
    expect(textOf(help)).toContain('oldest first');
    expect(textOf(help)).toContain('Self-approved (SuperAdmin)');
  });

  it('the switch also leaves out the closure of an investigation the reader took part in (closure-inbox concern 1)', () => {
    const help = inboxHelp({ asOf: null });
    const decidable = help.sections.find((section) => section.heading === 'Only what I can decide');
    expect(decidable?.text).toContain('your own requests, which a different approver decides, and the closure of an investigation you took part in.');
  });

  it('says "As of" only with the list’s time', () => {
    const help = inboxHelp({ asOf: null });
    expect(help.sections.some((section) => section.heading === 'Data basis')).toBe(false);
  });

  it('names no server, kind, scope or role code', () => {
    const text = textOf(inboxHelp({ asOf: '13 Nov 10:42' }));
    expect(text).not.toMatch(/server|\bkind\b|scope|manager_approver|production_accountant|finance_approver/i);
  });
});
