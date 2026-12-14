import { useMemo, useState } from 'react';
import { usePagedQuery } from '@/api/v2/queries/use-paged-query';
import type { SharedLessonView } from '@/api/v2/types/rca-knowledge';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { humanize } from '@/features/ux-kit/labels';
import { useKnowledgeDay } from '../use-knowledge-day';
import { LessonStatusBadge } from './lesson-status-badge';
import { SharedLessonDialog } from './shared-lesson-dialog';

const absent = (text: string) => <span className="text-muted-foreground">{text}</span>;

function columnsOf(day: (iso: string) => string): DataTableColumn<SharedLessonView>[] {
  return [
    { id: 'title', header: 'Lesson', cell: (lesson) => lesson.title },
    { id: 'status', header: 'Status', cell: (lesson) => <LessonStatusBadge status={lesson.lessonStatus} />, nowrap: true },
    { id: 'plant', header: 'Plant', cell: (lesson) => lesson.sourcePlant, nowrap: true },
    { id: 'mode', header: 'Failure mode', cell: (lesson) => (lesson.failureMode ? humanize(lesson.failureMode) : absent('Not recorded')) },
    { id: 'category', header: 'Equipment', cell: (lesson) => lesson.equipmentCategory ?? absent('Not recorded') },
    { id: 'shared', header: 'Shared', cell: (lesson) => day(lesson.sharedAt), nowrap: true },
  ];
}

/**
 * SME CA9: read-only lessons of other plants of the organization, newest first, on the shared table (one value per cell);
 * the whole row opens the lesson — problem, root cause and recommendations — in a dialog, as there is no page of another
 * plant's entry to open. Server pages of 20.
 */
export function SharedLessons() {
  const day = useKnowledgeDay();
  const paged = usePagedQuery<SharedLessonView>({ resource: 'rca-knowledge', path: '/rca-knowledge/shared', query: {}, key: { filters: { shared: true } } });
  const [open, setOpen] = useState<SharedLessonView | null>(null);
  const columns = useMemo(() => columnsOf(day), [day]);
  return (
    <>
      <DataTable
        caption="Lessons from other plants"
        columns={columns}
        rows={paged.rows}
        getRowKey={(lesson) => lesson.id}
        pager={paged.pager}
        status={paged.status}
        empty={{ text: 'No other plant of your organization has shared a lesson yet.' }}
        onRowClick={(lesson) => setOpen(lesson)}
        rowLabel={(lesson) => `Open lesson ${lesson.title}`}
      />
      {open && <SharedLessonDialog lesson={open} onClose={() => setOpen(null)} />}
    </>
  );
}
