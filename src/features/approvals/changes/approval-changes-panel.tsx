import { useState } from 'react';
import type { ApprovalChangeField, ApprovalChanges, ApprovalItem } from '@/api/v2/types/approvals';
import { Button } from '@/components/ui/button';
import { entriesInCurrency } from '@/features/display-currency/money-format';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { HEAD_CELL } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { changesHelp } from '../model/detail-help';
import { ChangeValue } from './change-value';
import { useApprovalChanges } from './use-approval-changes';

/** Money fields of one figure come in each reporting currency; only the display currency is shown. */
function inDisplayCurrency(fields: readonly ApprovalChangeField[], currency: string): ApprovalChangeField[] {
  const groups = new Map<string, ApprovalChangeField[]>();
  fields.forEach((field) => field.group && groups.set(field.group, [...(groups.get(field.group) ?? []), field]));
  const shown = new Set([...groups.values()].flatMap((group) => entriesInCurrency(group, (f) => f.currency, currency)));
  return fields.filter((field) => !field.group || shown.has(field));
}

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

const lower = (label: string | null, fallback: string) => (label ? label.charAt(0).toLowerCase() + label.slice(1) : fallback);

/** An RCA closure changes the state of an existing investigation: its own line, never "New record" (UI review 42.7). */
const closureLine = (decided: boolean) =>
  `Closure requested for this investigation: ${decided ? 'the decision is below.' : 'approve or reject the closure below.'}`;

/**
 * Fields another part of the page states (UI review 42.8–42.10): an RCA closure's investigation is the page title (its
 * own page the band's "Investigation" link), its state the band's badge, and who asked and when the decision card's
 * request line.
 */
const SHOWN_ELSEWHERE: Readonly<Record<string, readonly string[]>> = {
  'rca-closure': ['title', 'status', 'closureRequestedBy', 'closureRequestedAt'],
};

/** A record without a predecessor: pending it needs approval in full; decided it was the first version (fix round 9). */
const fullLine = (decided: boolean) =>
  decided ? 'First version: no version before it.' : 'New record: no approved version before it, so every field needs your approval.';

/** The comparison basis in one line (page 42 ruling 5). */
function basisLine(view: Pick<ApprovalChanges, 'kind' | 'mode' | 'beforeLabel' | 'afterLabel'>, changedCount: number, decided: boolean): string {
  const before = lower(view.beforeLabel, 'approved version');
  if (view.kind === 'rca-closure') return closureLine(decided);
  if (view.mode === 'full') return fullLine(decided);
  if (view.mode === 'compare') return `${view.afterLabel} beside the ${before}.`;
  if (changedCount === 0) return `No field changes against the ${before}: only the version is new.`;
  return `Against the ${before}: ${changedCount} field${changedCount === 1 ? ' changes' : 's change'}.`;
}

/** The rows the table may show: in the display currency, without the facts stated elsewhere on the page. */
function shownFields(view: ApprovalChanges, currency: string): ApprovalChangeField[] {
  const elsewhere = SHOWN_ELSEWHERE[view.kind] ?? [];
  return inDisplayCurrency(view.fields, currency).filter((field) => !elsewhere.includes(field.key));
}

function ChangesTable({ view, decided }: { view: ApprovalChanges; decided: boolean }) {
  const { currency } = useDisplayCurrency();
  const [showAll, setShowAll] = useState(false);
  const fields = shownFields(view, currency);
  const changed = fields.filter((field) => field.changed);
  const hideUnchanged = view.mode === 'diff' && changed.length > 0 && !showAll;
  const rows = hideUnchanged ? changed : fields;
  return (
    <div className="space-y-2" data-testid="approval-changes" data-mode={view.mode}>
      <p className="text-sm text-muted-foreground" data-testid="approval-changes-basis">{basisLine(view, changed.length, decided)}</p>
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
        <Button variant="link" size="sm" className="px-0" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>
          {showAll ? 'Show only what changes' : `Show unchanged fields (${fields.length - changed.length})`}
        </Button>
      )}
    </div>
  );
}

/** What changes, bare (page 41's quick decision dialog, Ask 42.2): the request's fields against the version it replaces. */
export function ApprovalChangesPanel({ item }: { item: ApprovalItem }) {
  const query = useApprovalChanges(item);
  return (
    <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
      {query.data && <ChangesTable view={query.data} decided={false} />}
    </DataState>
  );
}

/** The approval page's "What changes" card (page 42 rulings 4, 5), with its help. */
export function ApprovalChangesCard({ item }: { item: ApprovalItem }) {
  const query = useApprovalChanges(item);
  return (
    <Section framed title="What changes" help={changesHelp(query.data?.mode, item.kind, Boolean(item.outcome))}>
      <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
        {query.data && <ChangesTable view={query.data} decided={Boolean(item.outcome)} />}
      </DataState>
    </Section>
  );
}
