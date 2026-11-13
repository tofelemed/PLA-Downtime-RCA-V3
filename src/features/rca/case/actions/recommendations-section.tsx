import { useCapabilities } from '@/features/auth/use-capabilities';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { RcaRecommendationItem } from '@/api/v2/types/rca';
import { Button } from '@/components/ui/button';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { DataTable, type DataTableEmpty } from '@/features/ux-kit/data-table';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { useUserNames } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { RECOMMENDATION_PRIORITIES, RECOMMENDATION_STATUS_OPTIONS } from '../../model/recommendation-form';
import { useRcaFormat } from '../../use-rca-format';
import { CaseCard } from '../components/case-card';
import { useCaseWorkspace } from '../case-context';
import { CreateTaskButton, TasksLink } from './create-task-button';
import { recommendationColumns } from './recommendation-columns';
import { recommendationsHelp } from './recommendations-help';

interface Filters {
  text: string;
  status: string;
  priority: string;
}

const NO_FILTERS: Filters = { text: '', status: '', priority: '' };
const STATUS_VALUES = ['', ...RECOMMENDATION_STATUS_OPTIONS.map((option) => option.value)];
const PRIORITY_VALUES = ['', ...RECOMMENDATION_PRIORITIES];
const statusWord = (value: string) => RECOMMENDATION_STATUS_OPTIONS.find((option) => option.value === value)?.label ?? 'All statuses';
const priorityWord = (value: string) => value || 'All priorities';

const keep = (row: RcaRecommendationItem, f: Filters) =>
  (f.status === '' || (row.status ?? 'Open') === f.status) &&
  (f.priority === '' || row.priority === f.priority) &&
  (f.text === '' || `${row.title} ${row.description ?? ''}`.toLowerCase().includes(f.text.toLowerCase()));

function AddRecommendationLink({ to, testId }: { to: string; testId?: string }) {
  return (
    <Button asChild size="sm">
      <Link to={to} data-testid={testId}>
        <ActionIcon.add aria-hidden="true" className="mr-1 h-4 w-4" />
        Add recommendation
      </Link>
    </Button>
  );
}

/** Search, status and priority on one line (ruling 32): no visible labels, named by the placeholder and the options, fixed widths. */
function FilterBar({ filters, onChange }: { filters: Filters; onChange: (next: Filters) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="rec-filters">
      <DebouncedSearchInput id="rec-search" label="Search recommendations" placeholder="Title or description" className="sm:w-72 [&_input]:h-9" value={filters.text} onChange={(text) => onChange({ ...filters, text })} />
      <BandSelect id="rec-status-filter" label="Status" value={filters.status} options={STATUS_VALUES} labelOf={statusWord} onChange={(status) => onChange({ ...filters, status })} widthClass="w-full sm:w-44" />
      <BandSelect id="rec-priority-filter" label="Priority" value={filters.priority} options={PRIORITY_VALUES} labelOf={priorityWord} onChange={(priority) => onChange({ ...filters, priority })} widthClass="w-full sm:w-40" />
    </div>
  );
}

function emptyOf(total: number, readOnly: boolean, newPath: string, clear: () => void): DataTableEmpty {
  if (total > 0) {
    return { title: 'No recommendations', text: 'None matches the filters.', action: <Button type="button" size="sm" variant="outline" onClick={clear}>Clear filters</Button> };
  }
  return { title: 'No recommendations', text: 'No recommendation yet.', action: readOnly ? undefined : <AddRecommendationLink to={newPath} /> };
}

/** The card head's actions (ruling 32): writers create a task and add a recommendation; everyone gets "Tasks ↗". */
function HeadActions({ readOnly, newPath }: { readOnly: boolean; newPath: string }) {
  return (
    <>
      {!readOnly && <CreateTaskButton />}
      {!readOnly && <AddRecommendationLink to={newPath} testId="add-recommendation" />}
      <TasksLink />
    </>
  );
}

/**
 * Recommendations of the investigation (stored with it; page 19 rulings 32, 33): no count (the rows say it), one help,
 * the filters on one line, status badges with glyphs, stacked rows below 640 px; a row opens its edit page for writers.
 */
export function RecommendationsSection() {
  const { rca, readOnly, basePath } = useCaseWorkspace();
  const navigate = useNavigate();
  const users = useUserNames();
  const { shortDay } = useRcaFormat();
  const stacked = !useMediaQuery('(min-width: 640px)', true);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const rows = useMemo(() => rca.recommendations.filter((row) => keep(row, filters)), [rca.recommendations, filters]);
  const { canViewMoney: money } = useCapabilities();
  const cols = useMemo(() => recommendationColumns({ owner: users.nameOf, day: shortDay, readOnly, basePath, money, stacked }), [users, shortDay, readOnly, basePath, money, stacked]);
  const newPath = `${basePath}/actions/recommendations/new`;
  return (
    <CaseCard title="Recommendations" help={recommendationsHelp()} actions={<HeadActions readOnly={readOnly} newPath={newPath} />} testId="recommendations-card">
      <FilterBar filters={filters} onChange={setFilters} />
      <div data-testid="rec">
        <DataTable
          caption="Recommendations"
          columns={cols}
          rows={rows}
          getRowKey={(row) => row.id}
          empty={emptyOf(rca.recommendations.length, readOnly, newPath, () => setFilters(NO_FILTERS))}
          onRowClick={readOnly ? undefined : (row) => navigate(`${basePath}/actions/recommendations/${encodeURIComponent(row.id)}/edit`)}
          rowLabel={(row) => `Edit recommendation ${row.title}`}
        />
      </div>
    </CaseCard>
  );
}
