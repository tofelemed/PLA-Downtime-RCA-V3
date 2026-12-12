import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, type DataTableEmpty } from '@/features/ux-kit/data-table';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { useUserNames } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ActionIcon } from '@/lib/icons';
import { evidenceTypeText } from '../../model/absence-words';
import { EVIDENCE_TYPES } from '../../model/evidence-form';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { evidenceColumns } from './evidence-columns';
import { EVIDENCE_HELP } from './evidence-help';

/** Text search over the case's evidence (in memory: the list is part of the case). */
function matches(item: RcaEvidenceItem, text: string, collector: string): boolean {
  if (!text) return true;
  const haystack = [item.title, item.type, item.description, item.task, collector, ...item.tags].join(' ').toLowerCase();
  return haystack.includes(text.toLowerCase());
}

function AddEvidenceLink({ to, testId }: { to: string; testId?: string }) {
  return (
    <Button asChild size="sm">
      <Link to={to} data-testid={testId}>
        <ActionIcon.add aria-hidden="true" className="mr-1 h-4 w-4" />
        Add evidence
      </Link>
    </Button>
  );
}

/** The type of each count; an item without a recorded type is counted apart, never as a "Note" (Ask 4). */
const NOT_RECORDED = 'Not recorded';
const typeOf = (item: RcaEvidenceItem) => item.type ?? NOT_RECORDED;

/** The number of items per evidence type, as small badges that never wrap; "Not recorded n" only when there are such items. */
function TypeCounts({ evidence }: { evidence: readonly RcaEvidenceItem[] }) {
  const { number } = useNumberFormat();
  const unrecorded = evidence.filter((item) => item.type === null).length;
  const types: readonly string[] = unrecorded > 0 ? [...EVIDENCE_TYPES, NOT_RECORDED] : EVIDENCE_TYPES;
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Evidence by type">
      {types.map((type) => (
        <Badge key={type} variant="secondary" className="whitespace-nowrap font-normal">
          {type === NOT_RECORDED ? NOT_RECORDED : evidenceTypeText(type)} {number(evidence.filter((item) => typeOf(item) === type).length)}
        </Badge>
      ))}
    </div>
  );
}

/**
 * `/rca/:caseId/evidence` (page 19 rulings 18–20): the case's evidence with counts per type, no count in the head (the
 * rows say it); the search is named by its placeholder and shares the counts' line. Rows open the item.
 */
export function EvidenceListPage() {
  const { rca, readOnly, basePath } = useCaseWorkspace();
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const peopleIds = useMemo(() => rca.evidence.flatMap((item) => [item.collectedBy, item.taskAssigneeId]), [rca.evidence]);
  const users = useUserNames(peopleIds);
  const { shortDay } = useRcaFormat();
  const [search, setSearch] = useState('');
  const text = search.trim();
  const rows = useMemo(() => rca.evidence.filter((item) => matches(item, text, users.nameOf(item.collectedBy))), [rca.evidence, text, users]);
  const cols = useMemo(() => evidenceColumns({ shortDay, userName: users.nameOf, wide }), [shortDay, users.nameOf, wide]);
  const newPath = `${basePath}/evidence/new`;
  const empty: DataTableEmpty = text
    ? { title: 'No evidence', text: 'No evidence matches the search.', action: <Button type="button" size="sm" variant="outline" onClick={() => setSearch('')}>Clear search</Button> }
    : { title: 'No evidence', text: 'Nothing collected yet.', action: readOnly ? undefined : <AddEvidenceLink to={newPath} /> };
  return (
    <CaseCard title="Evidence" help={EVIDENCE_HELP} actions={readOnly ? null : <AddEvidenceLink to={newPath} testId="add-evidence" />} testId="evidence-card">
      <div className="flex flex-wrap items-center gap-3" data-testid="evidence-toolbar">
        <DebouncedSearchInput label="Search evidence" placeholder="Title, type, request or collector" value={search} onChange={setSearch} className="sm:w-72" />
        <TypeCounts evidence={rca.evidence} />
      </div>
      <div data-testid="evidence-list">
        <DataTable
          caption="Evidence of the investigation"
          columns={cols}
          rows={rows}
          getRowKey={(row) => row.id}
          empty={empty}
          onRowClick={(row) => navigate(`${basePath}/evidence/${encodeURIComponent(row.id)}`)}
          rowLabel={(row) => `Open evidence ${row.title}`}
        />
      </div>
    </CaseCard>
  );
}
