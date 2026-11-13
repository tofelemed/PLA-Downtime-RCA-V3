import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { myOpenTasksHelp, SUMMARY_INFO, taskCountsHelp, taskFormHelp, taskListHelp } from './task-help';

const headings = (content: CardHelpContent) => content.sections.map((section) => section.heading);
const allText = (content: CardHelpContent) => JSON.stringify(content);

describe('task help (page 27 ruling 6)', () => {
  it('the counts help: title, parts in order, the former info sentence word for word and the as-of time', () => {
    const help = taskCountsHelp({ asOf: '13 Nov 10:42' });
    expect(help.title).toBe('About task counts');
    expect(headings(help)).toEqual(['What it shows', 'How the counts fit together', 'Counts', 'Where the counts lead', 'Data basis']);
    expect(SUMMARY_INFO).toBe('Counts use search, priority and My tasks. Status and Overdue only filter the task list.');
    expect(help.sections[0].text).toBe(SUMMARY_INFO);
    expect(help.sections[1].lines).toEqual(['All tasks = Open + In progress + Completed + Cancelled', 'Overdue is part of Open and In progress; it is never added to them']);
    expect(help.sections[2].terms?.map((term) => term.term)).toEqual(['All tasks', 'Open · In progress', 'Completed · Cancelled', 'Overdue']);
    expect(help.sections[4].text).toBe('The plant’s tasks that match the search, priority and My tasks · as of 13 Nov 10:42.');
  });

  it('the counts help without an as-of time leaves the time out', () => {
    expect(taskCountsHelp({ asOf: null }).sections[4].text).toBe('The plant’s tasks that match the search, priority and My tasks.');
  });

  it('the list help: parts in order, every column, and that a completed task never completes its action', () => {
    const help = taskListHelp();
    expect(help.title).toBe('About the task list');
    expect(headings(help)).toEqual(['What it shows', 'Columns', 'Completing a task', 'Who can change tasks']);
    expect(help.sections[1].terms?.map((term) => term.term)).toEqual(['Task', 'Assignee', 'Priority', 'Status', 'Due', 'Linked to']);
    expect(String(help.sections[2].text)).toContain('never completes the action');
  });

  it('the task form help (page 28 ruling 3): parts in order, Remove link, and that completing never completes the action', () => {
    const help = taskFormHelp();
    expect(help.title).toBe('About tasks');
    expect(headings(help)).toEqual(['What a task is', 'Fields', 'Linked record', 'Completing a task', 'Delete or Cancelled']);
    expect(help.sections[1].terms?.map((term) => term.term)).toEqual(['Title · Description', 'Assignee', 'Due date', 'Priority', 'Status']);
    expect(String(help.sections[2].text)).toContain('“Remove link”');
    expect(String(help.sections[3].text)).toContain('never completes the action');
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
    for (const help of [taskCountsHelp({ asOf: '13 Nov 10:42' }), taskListHelp(), taskFormHelp(), myOpenTasksHelp()]) {
      expect(allText(help)).not.toMatch(/server|payload|slice|bucket|engine|upsert/i);
    }
  });
});
