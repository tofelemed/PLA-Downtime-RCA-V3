import type { TaskView } from '@/api/v2/types/administration';

/** Whether a task can still be completed: open or in progress (completed and cancelled tasks are closed). */
export const isCompletable = (task: Pick<TaskView, 'status'>): boolean => task.status !== 'Completed' && task.status !== 'Cancelled';
