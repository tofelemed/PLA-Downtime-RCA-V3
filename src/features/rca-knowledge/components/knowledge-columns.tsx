import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { GLOSSARY } from '@/features/ux-kit/labels/glossary';
import { LessonStatusBadge, PublicationBadge } from './lesson-status-badge';
import { QualityScore } from './quality-score';

export interface KnowledgeColumnsContext {
  /** the plant day of an instant, "18 Oct 2026" */
  date: (iso: string | null) => string;
  prefetch: (id: string) => void;
  /** false while the band names one unit: every row is that unit (page 24 ruling 12, X6) */
  showUnit: boolean;
}

const unitOf = (row: RcaKnowledgeView) => row.unitName ?? (row.unitId ? 'Unknown unit' : GLOSSARY.wholePlant);
const closedOf = (row: RcaKnowledgeView, date: KnowledgeColumnsContext['date']) => date(row.closedAt ?? row.createdAt);

/** The title with its root cause on one clamped line, the full text in its tooltip; hover loads the entry ahead. */
function entryCell(row: RcaKnowledgeView, prefetch: (id: string) => void) {
  return (
    <span onMouseEnter={() => prefetch(row.id)}>
      <span className="block font-medium">{row.title}</span>
      {row.rootCause && (
        <span className="line-clamp-1 text-xs text-muted-foreground" title={row.rootCause}>
          {row.rootCause}
        </span>
      )}
    </span>
  );
}

/** The wide table (page 24 rulings 8–12): Entry · Lesson · Record quality · State · Unit · Asset · Helpful · Closed. */
export function wideColumns({ date, prefetch, showUnit }: KnowledgeColumnsContext): DataTableColumn<RcaKnowledgeView>[] {
  const columns: Array<DataTableColumn<RcaKnowledgeView> | null> = [
    { id: 'title', header: 'Entry', cell: (row) => entryCell(row, prefetch) },
    { id: 'lesson', header: 'Lesson', cell: (row) => <LessonStatusBadge status={row.lessonStatus} />, nowrap: true },
    { id: 'quality', header: 'Record quality', cell: (row) => <QualityScore score={row.qualityScore} />, align: 'right', nowrap: true },
    { id: 'published', header: 'State', cell: (row) => <PublicationBadge published={row.isPublished} />, nowrap: true },
    showUnit ? { id: 'unit', header: 'Unit', cell: unitOf } : null,
    { id: 'asset', header: 'Asset', cell: (row) => row.assetName ?? '—' },
    { id: 'helpful', header: 'Helpful', cell: (row) => row.helpfulCount, align: 'right' },
    { id: 'closed', header: 'Closed', cell: (row) => closedOf(row, date), nowrap: true },
  ];
  return columns.filter((column): column is DataTableColumn<RcaKnowledgeView> => column !== null);
}

/**
 * Below 640 px each entry stacks (ruling 13, X16): the title with the lesson badge; the root cause; record quality, state
 * and helpful votes; the unit, asset and closing day. A fact the row does not have is left out, never a bare "—".
 */
export function stackedColumns({ date, showUnit }: KnowledgeColumnsContext): DataTableColumn<RcaKnowledgeView>[] {
  return [
    {
      id: 'entry',
      header: 'Entry',
      cell: (row) => (
        <StackedCell
          testId="knowledge-stacked"
          lines={[
            { parts: [row.title], badge: <LessonStatusBadge status={row.lessonStatus} />, tone: 'strong' },
            { parts: row.rootCause ? [row.rootCause] : [], tone: 'muted' },
            { parts: [`Record quality ${row.qualityScore} / 100`, row.isPublished ? 'Published' : 'Unpublished', `Helpful ${row.helpfulCount}`], tone: 'muted', keepWhole: true },
            { parts: [showUnit ? unitOf(row) : null, row.assetName, `Closed ${closedOf(row, date)}`].filter((part): part is string => Boolean(part)), tone: 'muted' },
          ]}
        />
      ),
    },
  ];
}
