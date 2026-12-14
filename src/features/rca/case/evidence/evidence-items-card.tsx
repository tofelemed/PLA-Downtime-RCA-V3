import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, type DataTableEmpty } from '@/features/ux-kit/data-table';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { evidenceTypeText } from '../../model/absence-words';
import { EVIDENCE_TYPES } from '../../model/evidence-form';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { evidenceColumns } from './evidence-columns';

/** The Type filter: every type, one stored type, or items whose type was not recorded. */
const ALL = 'all';
const NONE = 'none';
type TypeChoice = string;
const TYPE_CHOICES: readonly TypeChoice[] = [ALL, ...EVIDENCE_TYPES, NONE];
const typeChoiceText = (choice: TypeChoice) => (choice === ALL ? 'All types' : choice === NONE ? 'Not recorded' : evidenceTypeText(choice));

function typeMatches(item: RcaEvidenceItem, choice: TypeChoice): boolean {
  if (choice === ALL) return true;
  return choice === NONE ? item.type === null : item.type === choice;
}

/** Text search over the case's evidence (in memory: the list is part of the case). */
function textMatches(item: RcaEvidenceItem, text: string, collector: string): boolean {
  if (!text) return true;
  const haystack = [item.title, item.type, item.description, item.task, collector, ...item.tags].join(' ').toLowerCase();
  return haystack.includes(text.toLowerCase());
}

function EvidenceFilters({ search, onSearch, type, onType }: { search: string; onSearch: (q: string) => void; type: TypeChoice; onType: (t: TypeChoice) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="evidence-toolbar">
      <DebouncedSearchInput className="w-56 max-w-none" label="Search evidence" value={search} onChange={onSearch} />
      <BandSelect<TypeChoice> id="evidence-type-filter" label="Type" value={type} options={TYPE_CHOICES} labelOf={typeChoiceText} onChange={onType} widthClass="w-auto" />
    </div>
  );
}

/** "Add evidence" (primary) in the card head: the step form, keeping the list query and the way back. */
function AddEvidenceButton({ to }: { to: string }) {
  const { search, state } = useLocation();
  return (
    <Button asChild size="sm">
      <Link to={{ pathname: to, search }} state={state} data-testid="add-evidence">
        Add evidence
      </Link>
    </Button>
  );
}

/**
 * The investigation's evidence items (P03 §10 item 5): search and Type in the head, "Add evidence" for writers on an
 * open investigation; the shared table, one value per cell, the whole row opens the item. No "?", no type counts.
 */
export function EvidenceItemsCard() {
  const { rca, readOnly, basePath } = useCaseWorkspace();
  const navigate = useNavigate();
  const { search: query, state } = useLocation();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const users = useUserNames(useMemo(() => rca.evidence.flatMap((item) => [item.collectedBy, item.taskAssigneeId]), [rca.evidence]));
  const { shortDay, shortDateTime } = useRcaFormat();
  const [search, setSearch] = useState('');
  const [type, setType] = useState<TypeChoice>(ALL);
  const text = search.trim();
  const rows = useMemo(
    () => rca.evidence.filter((item) => typeMatches(item, type) && textMatches(item, text, users.nameOf(item.collectedBy))),
    [rca.evidence, type, text, users],
  );
  const cols = useMemo(() => evidenceColumns({ shortDay, shortDateTime, userName: users.nameOf, wide }), [shortDay, shortDateTime, users.nameOf, wide]);
  const filtered = text !== '' || type !== ALL;
  const clear = () => {
    setSearch('');
    setType(ALL);
  };
  const empty: DataTableEmpty = filtered
    ? { text: 'No evidence matches these filters.', action: <Button type="button" size="sm" variant="secondary" onClick={clear}>Clear filters</Button> }
    : { text: 'Nothing collected yet.' };
  return (
    <Section
      framed
      title="Evidence items"
      filters={<EvidenceFilters search={search} onSearch={setSearch} type={type} onType={setType} />}
      actions={readOnly ? undefined : <AddEvidenceButton to={`${basePath}/evidence/new`} />}
      attributes={{ 'data-testid': 'evidence-card' }}
    >
      <div data-testid="evidence-list">
        <DataTable
          caption="Evidence items of the investigation"
          columns={cols}
          rows={rows}
          getRowKey={(row) => row.id}
          empty={empty}
          onRowClick={(row) => navigate({ pathname: `${basePath}/evidence/${encodeURIComponent(row.id)}`, search: query }, { state })}
          rowLabel={(row) => `Open evidence ${row.title}`}
        />
      </div>
    </Section>
  );
}
