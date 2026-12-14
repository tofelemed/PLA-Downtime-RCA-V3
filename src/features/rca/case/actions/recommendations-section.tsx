import { useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { RcaRecommendationItem } from '@/api/v2/types/rca';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, type DataTableEmpty } from '@/features/ux-kit/data-table';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { RECOMMENDATION_PRIORITIES, RECOMMENDATION_STATUS_OPTIONS } from '../../model/recommendation-form';
import { subPathOf } from '../../model/case-sections';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { recommendationColumns } from './recommendation-columns';
import { RecommendationDialog } from './recommendation-dialog';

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

/** The recommendation dialog's address under `/rca/<id>`: `/actions/recommendations/new` or `…/<id>/edit` (old page URLs). */
const NEW_PATH = '/actions/recommendations/new';
const EDIT_PATH = /^\/actions\/recommendations\/([^/]+)\/edit$/;

type DialogRoute = { kind: 'new' } | { kind: 'edit'; id: string } | null;

function dialogRouteOf(subPath: string): DialogRoute {
  if (subPath === NEW_PATH) return { kind: 'new' };
  const edit = EDIT_PATH.exec(subPath);
  return edit ? { kind: 'edit', id: decodeURIComponent(edit[1]) } : null;
}

function emptyOf(total: number, clear: () => void): DataTableEmpty {
  if (total > 0) return { title: 'No recommendations', text: 'None matches the filters.', action: <Button type="button" variant="secondary" onClick={clear}>Clear filters</Button> };
  return { title: 'No recommendations', text: 'No recommendation yet.' };
}

/** Search, status and priority in the card head (owner 14 Dec 2026): no visible labels, named by the placeholder and the options. */
function FilterBar({ filters, onChange }: { filters: Filters; onChange: (next: Filters) => void }) {
  return (
    <>
      <DebouncedSearchInput id="rec-search" label="Search recommendations" placeholder="Title or description" className="sm:w-56" value={filters.text} onChange={(text) => onChange({ ...filters, text })} />
      <BandSelect id="rec-status-filter" label="Status" value={filters.status} options={STATUS_VALUES} labelOf={statusWord} onChange={(status) => onChange({ ...filters, status })} />
      <BandSelect id="rec-priority-filter" label="Priority" value={filters.priority} options={PRIORITY_VALUES} labelOf={priorityWord} onChange={(priority) => onChange({ ...filters, priority })} />
    </>
  );
}

/** The dialog the address asks for; a closed investigation or an unknown recommendation goes back to the actions. */
function RouteDialog({ route, actionsPath }: { route: DialogRoute; actionsPath: string }) {
  const { rca, readOnly } = useCaseWorkspace();
  const navigate = useNavigate();
  if (!route) return null;
  const existing = route.kind === 'edit' ? rca.recommendations.find((row) => row.id === route.id) : undefined;
  if (readOnly || (route.kind === 'edit' && !existing)) return <Navigate to={actionsPath} replace />;
  return <RecommendationDialog key={route.kind === 'edit' ? route.id : 'new'} existing={existing} onClose={() => navigate(actionsPath)} />;
}

/**
 * Recommendations of the investigation (P03 D10, §10 item 7): filters in the card head, "Add recommendation" at its end
 * (writers), status badges, stacked rows below 640 px; a writer's row opens the recommendation's dialog. The dialog keeps
 * the former page addresses, so old links still open it.
 */
export function RecommendationsSection() {
  const { rca, readOnly, basePath } = useCaseWorkspace();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const users = useUserNames();
  const { shortDay } = useRcaFormat();
  const stacked = !useMediaQuery('(min-width: 640px)', true);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const rows = useMemo(() => rca.recommendations.filter((row) => keep(row, filters)), [rca.recommendations, filters]);
  const { canViewMoney: money } = useCapabilities();
  const cols = useMemo(() => recommendationColumns({ owner: users.nameOf, day: shortDay, readOnly, basePath, money, stacked }), [users, shortDay, readOnly, basePath, money, stacked]);
  const add = readOnly ? undefined : (
    <Button asChild variant="secondary">
      <Link to={`${basePath}${NEW_PATH}`} data-testid="add-recommendation">
        Add recommendation
      </Link>
    </Button>
  );
  return (
    <Section framed title="Recommendations" className="scroll-mt-24" attributes={{ 'data-testid': 'recommendations-card' }} filters={<FilterBar filters={filters} onChange={setFilters} />} actions={add}>
      <div data-testid="rec">
        <DataTable
          caption="Recommendations"
          columns={cols}
          rows={rows}
          getRowKey={(row) => row.id}
          empty={emptyOf(rca.recommendations.length, () => setFilters(NO_FILTERS))}
          onRowClick={readOnly ? undefined : (row) => navigate(`${basePath}/actions/recommendations/${encodeURIComponent(row.id)}/edit`)}
          rowLabel={(row) => `Edit recommendation ${row.title}`}
        />
      </div>
      <RouteDialog route={dialogRouteOf(subPathOf(pathname, basePath))} actionsPath={`${basePath}/actions`} />
    </Section>
  );
}
