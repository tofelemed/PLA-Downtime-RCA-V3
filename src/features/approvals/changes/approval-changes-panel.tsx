import { useState } from 'react';
import type { ApprovalChangeField, ApprovalChanges, ApprovalItem } from '@/api/v2/types/approvals';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { HEAD_CELL } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { ChangeValue } from './change-value';
import { changesBasis, shownFields } from './changes-basis';
import { useApprovalChanges } from './use-approval-changes';

/** A changed row keeps its weight and carries the neutral "Changed" badge; the state is in the badge, not a tint. */
function Row({ field, view }: { field: ApprovalChangeField; view: ApprovalChanges }) {
  const twoSided = view.mode !== 'full';
  return (
    <tr className={field.changed ? 'border-t font-medium' : 'border-t'} data-testid="approval-change-row" data-changed={field.changed}>
      <th scope="row" className="px-2 py-1.5 text-left align-top font-normal">
        {field.label}
        {field.changed && <StatusBadge tone="neutral" className="ml-2">Changed</StatusBadge>}
      </th>
      {twoSided && <td className="break-words px-2 py-1.5 align-top"><ChangeValue field={field} value={field.before} /></td>}
      <td className="break-words px-2 py-1.5 align-top"><ChangeValue field={field} value={field.after} /></td>
    </tr>
  );
}

/** The one table-header look (UI review 42.3): small, uppercase and muted, as every report table. */
const HEAD = `${HEAD_CELL} px-2 py-1.5 text-left`;

/** The field table; in a diff only what changes, with an outlined toggle for the unchanged fields. */
function ChangesTable({ view }: { view: ApprovalChanges }) {
  const [showAll, setShowAll] = useState(false);
  const fields = shownFields(view);
  const changed = fields.filter((field) => field.changed);
  const hideUnchanged = view.mode === 'diff' && changed.length > 0 && !showAll;
  const rows = hideUnchanged ? changed : fields;
  return (
    <div className="space-y-2" data-testid="approval-changes" data-mode={view.mode}>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full table-fixed text-sm">
          <caption className="sr-only">What changes, field by field</caption>
          <thead>
            <tr>
              <th scope="col" className={HEAD}>Field</th>
              {view.mode !== 'full' && <th scope="col" className={HEAD}>{view.beforeLabel}</th>}
              <th scope="col" className={HEAD}>{view.afterLabel}</th>
            </tr>
          </thead>
          <tbody>{rows.map((field) => <Row key={field.key} field={field} view={view} />)}</tbody>
        </table>
      </div>
      {view.mode === 'diff' && changed.length > 0 && fields.length > changed.length && (
        <Button variant="outline" size="sm" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>
          {showAll ? 'Show only what changes' : `Show unchanged fields (${fields.length - changed.length})`}
        </Button>
      )}
    </div>
  );
}

/** The comparison in a few words, as a neutral badge (beside the card's title, or above the table in a dialog). */
const BasisBadge = ({ view, decided }: { view: ApprovalChanges; decided: boolean }) => (
  <StatusBadge tone="neutral" data-testid="approval-changes-basis">{changesBasis(view, decided)}</StatusBadge>
);

/** What changes, bare (the list's quick decision dialog): the basis badge, then the request's fields. */
export function ApprovalChangesPanel({ item }: { item: ApprovalItem }) {
  const query = useApprovalChanges(item);
  return (
    <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
      {query.data && (
        <div className="space-y-2">
          <BasisBadge view={query.data} decided={false} />
          <ChangesTable view={query.data} />
        </div>
      )}
    </DataState>
  );
}

/** The approval page's "What changes" card: the basis badge beside the title, the table inside; no help. */
export function ApprovalChangesCard({ item }: { item: ApprovalItem }) {
  const query = useApprovalChanges(item);
  const decided = Boolean(item.outcome);
  return (
    <Section framed title="What changes" titleAside={query.data ? <BasisBadge view={query.data} decided={decided} /> : undefined}>
      <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
        {query.data && <ChangesTable view={query.data} />}
      </DataState>
    </Section>
  );
}
