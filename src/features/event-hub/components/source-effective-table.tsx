import type { ReactNode } from 'react';
import type { EventRevisionView } from '@/api/v2/types/events';
import { useUserNames } from '@/features/ux-kit/labels';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { factLabel, factText, isEmptyFact, type FactResolvers } from '../model/fact-display';
import { lastUserChangeOf, latestFacts } from '../model/source-facts';
import { useFactResolvers } from '../hooks/use-fact-resolvers';

export interface SourceEffectiveTableProps {
  revisions: readonly EventRevisionView[];
  /** fields the user overrode (from the event view) */
  overriddenFields: readonly string[];
  /**
   * O1: the event's current state and coding from the event row (`currentStateFacts`). "In use" shows these,
   * so it always matches the state strip; the revision facts stay history in the History view.
   */
  current?: Readonly<Record<string, unknown>>;
}

interface FactRow {
  field: string;
  effective: string | null;
  source: string | null;
  differs: boolean;
  overridden: boolean;
  /** user id of the last manual change of an overridden field (null: not in the revision log) */
  changedBy: string | null;
}

/** Facts that are bookkeeping, not event values: kept out of the comparison. */
const HIDDEN_FIELDS: ReadonlySet<string> = new Set(['id', 'tenantId', 'tenantUuid', 'rowVersion', 'canonicalId', 'occurrenceId', 'eventId']);

const NotRecorded = () => <span className="text-muted-foreground">Not recorded</span>;
const shown = (text: string | null): ReactNode => (text === null ? <NotRecorded /> : text);
/** Below 640 px a value may break anywhere, so the three columns keep their shares at 390 px (fix round 30.2). */
const shownNarrow = (text: string | null): ReactNode => (text === null ? <NotRecorded /> : <span className="[overflow-wrap:anywhere]">{text}</span>);

type Facts = Readonly<Record<string, unknown>>;

function rowOf(field: string, facts: { effective: Facts; source: Facts | null }, revisions: readonly EventRevisionView[], context: { overridden: readonly string[]; resolvers: FactResolvers }): FactRow {
  const text = (value: unknown) => (isEmptyFact(value) ? null : factText(field, value, context.resolvers));
  const effective = text(facts.effective[field]);
  const source = facts.source ? text(facts.source[field]) : null;
  const overridden = context.overridden.includes(field);
  return {
    field,
    effective,
    source,
    differs: facts.source !== null && field in facts.source && source !== effective,
    overridden,
    changedBy: overridden ? lastUserChangeOf(revisions, field)?.actorId ?? null : null,
  };
}

/** The Values rows, A–Z, and the fields empty on both sides (named in one line under the table, ruling 26). */
function useValueRows({ revisions, overriddenFields, current = {} }: SourceEffectiveTableProps) {
  const resolvers = useFactResolvers({ short: true });
  const latest = latestFacts(revisions);
  const effective = { ...latest.effective, ...current };
  const facts = { effective, source: latest.source };
  const fields = [...new Set([...Object.keys(effective), ...Object.keys(latest.source ?? {})])].filter((field) => !HIDDEN_FIELDS.has(field));
  const rows = fields.map((field) => rowOf(field, facts, revisions, { overridden: overriddenFields, resolvers })).sort((a, b) => factLabel(a.field).localeCompare(factLabel(b.field)));
  return { kept: rows.filter((row) => row.effective !== null || row.source !== null), empty: rows.filter((row) => row.effective === null && row.source === null), manual: latest.source === null };
}

/** The field's name with its badges beside it, or below 640 px under it, free to wrap (fix round 30.2). */
function FieldCell({ row, changedByName, narrow }: { row: FactRow; changedByName: string | null; narrow: boolean }) {
  const badge = narrow ? 'whitespace-normal' : undefined;
  return (
    <span className={narrow ? 'flex flex-col items-start gap-1' : 'flex flex-wrap items-center gap-2'} data-testid="value-field">
      {factLabel(row.field)}
      {row.overridden && (
        <StatusBadge tone="neutral" className={badge} data-testid="override-badge">
          {changedByName ? `Changed by ${changedByName}` : 'Changed in Traverse Forge'}
        </StatusBadge>
      )}
      {row.differs && (
        <StatusBadge tone="warning" icon={toneIcon('warning')} className={badge} data-testid="differs-badge">
          Differs from the source
        </StatusBadge>
      )}
    </span>
  );
}

/** Field · In use · From the source; below 640 px fixed shares of about 40 / 30 / 30 so all three fit at 390 px. */
function valueColumns({ manual, narrow, nameOf }: { manual: boolean; narrow: boolean; nameOf: (id: string) => string }): DataTableColumn<FactRow>[] {
  const value = narrow ? shownNarrow : shown;
  const share = (width: string) => (narrow ? width : undefined);
  return [
    { id: 'field', header: 'Field', width: share('40%'), cell: (row) => <FieldCell row={row} changedByName={row.changedBy ? nameOf(row.changedBy) : null} narrow={narrow} /> },
    { id: 'effective', header: 'In use', width: share('30%'), cell: (row) => value(row.effective) },
    ...(manual ? [] : [{ id: 'source', header: 'From the source', width: share('30%'), wrapHeader: narrow, cell: (row: FactRow) => value(row.source) }]),
  ];
}

/**
 * ING06 Values (page 30 ruling 26): Field · In use · From the source, A–Z; an override is a neutral badge, a difference a
 * warning badge; fields empty on both sides leave the table and are named in one muted line; a manual event has no
 * source column.
 */
export function SourceEffectiveTable(props: SourceEffectiveTableProps) {
  const users = useUserNames(props.revisions.map((revision) => revision.actorId));
  const { kept, empty, manual } = useValueRows(props);
  const narrow = !useMediaQuery('(min-width: 640px)', true);
  const columns = valueColumns({ manual, narrow, nameOf: users.nameOf });
  return (
    <div data-testid="source-effective" className="space-y-2">
      <DataTable caption="Values in use and values from the source" columns={columns} rows={kept} getRowKey={(row) => row.field} density="compact" empty={{ title: 'No revisions recorded' }} />
      {empty.length > 0 && (
        <p className="text-sm text-muted-foreground" data-testid="values-not-recorded">
          Not recorded: {empty.map((row) => factLabel(row.field)).join(', ')}.
        </p>
      )}
    </div>
  );
}
