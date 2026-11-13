import type { TaskSummaryView, TaskView } from '@/api/v2/types/administration';

/**
 * The task world of the page 27 and 28 tests (shapes of `sample.html`): today is 13 Nov 2026 on the plant clock
 * (Asia/Tehran), a due day is stored as its 23:59 plant time, names are HDPE-TRAIN personas.
 */
export const NOW = '2026-11-13T07:12:00Z';

const base = {
  assignedById: 'u-reza',
  assignedByName: 'Reza',
  completedAt: null,
  rcaActionId: null,
  createdAt: '2026-11-07T05:42:00Z',
  updatedAt: '2026-11-07T05:42:00Z',
};

/** Overdue, in progress, carrying an investigation's action. */
export const ACTION_TASK: TaskView = {
  ...base,
  id: 't1',
  title: 'Replace drive coupling on EXT1-Main',
  description: 'Action of investigation "Main drive trip 17 Oct"',
  assigneeId: 'u-farid',
  assigneeName: 'Farid',
  priority: 'High',
  status: 'In Progress',
  dueDate: '2026-11-12T20:29:00Z',
  overdue: true,
  linkType: 'RCA',
  linkId: 'c1',
  rcaActionId: 'a1',
};

const CASE_TASK: TaskView = {
  ...base,
  id: 't2',
  title: 'Order a spare drive-end bearing for the gear pump',
  description: 'Keep one bearing in the central store. Recommendation of investigation "Gear pump bearing noise"',
  assigneeId: 'u-reza',
  assigneeName: 'Reza',
  priority: 'Critical',
  status: 'Open',
  dueDate: '2026-11-10T20:29:00Z',
  overdue: true,
  linkType: 'RCA',
  linkId: 'c2',
};

const MEDIUM_TASK: TaskView = {
  ...base,
  id: 't3',
  title: 'Check gear pump bearing temperature trend daily',
  description: 'Recommendation of investigation "Gear pump bearing noise"',
  assigneeId: 'u-leila',
  assigneeName: 'Leila',
  priority: 'Medium',
  status: 'Open',
  dueDate: '2026-11-15T20:29:00Z',
  overdue: false,
  linkType: 'RCA',
  linkId: 'c2',
};

const UNDATED_TASK: TaskView = {
  ...base,
  id: 't4',
  title: 'Update the start-up checklist after grade change',
  description: null,
  assigneeId: 'u-omid',
  assigneeName: 'Omid',
  priority: 'Low',
  status: 'Open',
  dueDate: null,
  overdue: false,
  linkType: 'RCARecommendation',
  linkId: 'r1',
};

const COMPLETED_TASK: TaskView = {
  ...base,
  id: 't5',
  title: 'Clean cutter hub after the planned stop',
  description: 'Pelletizer PEL-01, planned stop 2 Nov',
  assigneeId: 'u-omid',
  assigneeName: 'Omid',
  priority: 'Medium',
  status: 'Completed',
  dueDate: '2026-11-02T20:29:00Z',
  completedAt: '2026-11-02T10:00:00Z',
  overdue: false,
  linkType: 'ProductionEvent',
  linkId: 'e1',
};

export const TASKS: readonly TaskView[] = [ACTION_TASK, CASE_TASK, MEDIUM_TASK, UNDATED_TASK, COMPLETED_TASK];

export const SUMMARY: TaskSummaryView = { total: 12, open: 5, inProgress: 3, completed: 3, cancelled: 1, overdue: 2, asOf: '2026-11-13T07:12:00Z' };

/** The page 28 edit task completed on 9 Nov 14:20 plant time. */
export const COMPLETED_ACTION_TASK: TaskView = { ...ACTION_TASK, status: 'Completed', overdue: false, completedAt: '2026-11-09T10:50:00Z' };

export const MEMBERS = [
  { id: 'u-farid', name: 'Farid' },
  { id: 'u-leila', name: 'Leila' },
  { id: 'u-omid', name: 'Omid' },
];
