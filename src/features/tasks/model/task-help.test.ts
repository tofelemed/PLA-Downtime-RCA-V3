import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { myOpenTasksHelp, taskLinkHelp, taskListHelp } from './task-help';

const headings = (content: CardHelpContent) => content.sections.map((section) => section.heading);
const allText = (content: CardHelpContent) => JSON.stringify(content);

describe('task help (owner P01 D4: rules only)', () => {
  it('the list help: order, overdue and that a completed task never completes its action', () => {
    const help = taskListHelp();
    expect(help.title).toBe('About the task list');
    expect(headings(help)).toEqual(['Order', 'Overdue', 'Completing a task']);
    expect(String(help.sections[0].text)).toContain('tasks without a due date last');
    expect(String(help.sections[2].text)).toContain('never completes the action');
  });

  it('the linked record help: completing never completes the action; Remove link', () => {
    const help = taskLinkHelp();
    expect(headings(help)).toEqual(['Completing a task', 'Remove link']);
    expect(String(help.sections[0].text)).toContain('never completes the action');
  });

  it('My work’s open tasks (page 36 ruling 16): parts in order, no Assignee, completing never completes the action', () => {
    const help = myOpenTasksHelp();
    expect(help.eyebrow).toBe('My work');
    expect(help.title).toBe('About my open tasks');
    expect(headings(help)).toEqual(['What it shows', 'Columns', 'Completing a task', 'All my tasks']);
    const columns = help.sections[1].terms ?? [];
    expect(columns.map((term) => term.term)).toEqual(['Task', 'Priority', 'Status', 'Due', 'Linked to']);
    expect(columns.find((term) => term.term === 'Status')?.text).toBe('Open or In progress');
    expect(String(help.sections[2].text)).toMatch(/^Open the task to complete it\. /);
    expect(String(help.sections[2].text)).toContain('never completes the action');
    expect(String(help.sections[3].text)).toContain('My tasks on');
  });

  it('no code words in any task help', () => {
    for (const help of [taskListHelp(), taskLinkHelp(), myOpenTasksHelp()]) {
      expect(allText(help)).not.toMatch(/server|payload|slice|bucket|engine|upsert/i);
    }
  });
});
