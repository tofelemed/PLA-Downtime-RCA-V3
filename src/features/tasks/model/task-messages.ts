import type { ErrorMessage } from '@/features/ux-kit/errors';

/**
 * Refusals of the task form in its own words (page 28 ruling 10), the `context` of its inline alert: an assignee who is
 * no longer an active member, and a task linked to a closed investigation.
 */
export const TASK_MESSAGES: Readonly<Record<string, ErrorMessage>> = {
  INVALID_ASSIGNEE: { title: 'The assignee is not an active member of this plant', text: 'Choose another person.' },
  CASE_CLOSED: { title: 'The investigation is closed', text: 'Reopen it to add tasks, or remove the link.' },
};
