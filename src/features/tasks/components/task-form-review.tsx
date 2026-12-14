import { usePlantDates } from '@/features/admin/shared/use-plant-dates';
import { Absent, FactRows, type Fact } from '@/features/rca/case/actions/fact-rows';
import { labelOf, TASK_PRIORITY_LABELS, TASK_STATUS_LABELS, useUserNames } from '@/features/ux-kit/labels';
import type { TaskFormValues } from '../model/task-form';
import { useTaskDates } from '../model/task-dates';
import { LinkedTo } from './task-link';

/** Review of New task: every field as it will be sent, absence in words. */
export function TaskFormReview({ values }: { values: TaskFormValues }) {
  const users = useUserNames([values.assigneeId]);
  const dates = usePlantDates();
  const { dueText } = useTaskDates();
  const facts: Fact[] = [
    { label: 'Title', value: values.title.trim() || <Absent>No title</Absent> },
    { label: 'Description', value: values.description.trim() || <Absent>No description</Absent> },
    { label: 'Assignee', value: values.assigneeId ? users.nameOf(values.assigneeId) : <Absent>No assignee</Absent> },
    { label: 'Due date', value: values.dueDate ? dueText(dates.endOfDay(values.dueDate)) : <Absent>No due date</Absent> },
    { label: 'Priority', value: values.priority ? labelOf(TASK_PRIORITY_LABELS, values.priority) : <Absent>Not chosen</Absent> },
    { label: 'Status', value: values.status ? labelOf(TASK_STATUS_LABELS, values.status) : <Absent>Not chosen: the task starts Open</Absent> },
    { label: 'Linked to', value: <LinkedTo task={{ linkType: values.linkType || null, linkId: values.linkId || null, rcaActionId: null }} /> },
  ];
  return <FactRows facts={facts} testId="task-review" />;
}
