import type { ReactNode } from 'react';
import type { RecordFact } from '@/features/master-data/plant-equipment/record-facts';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { detailText, isInlineImage, type DetailChange, type EntryDetails } from '../model/audit-details';

/** A recorded value in a cell: an inline image as its picture, nothing as "Not set", anything else whole (wrapping). */
function valueCell(value: unknown): ReactNode {
  if (isInlineImage(value)) return <img src={value} alt="Recorded image" className="h-8 w-8 rounded border object-contain" />;
  const text = detailText(value);
  if (!text) return <span className="text-muted-foreground">Not set</span>;
  return <span className="whitespace-pre-wrap break-words">{text}</span>;
}

const COLUMNS: ReadonlyArray<DataTableColumn<DetailChange>> = [
  { id: 'field', header: 'Field', cell: (change) => change.label, nowrap: true },
  { id: 'before', header: 'Before', cell: (change) => valueCell(change.before) },
  { id: 'after', header: 'After', cell: (change) => valueCell(change.after) },
];

/** The change as a compact two-column diff (owner 14 Dec 2026): one row per recorded field, Before · After. */
export function ChangeCard({ changes }: { changes: readonly DetailChange[] }) {
  return (
    <Section framed title="Change" attributes={{ 'data-testid': 'audit-entry-change' }}>
      <DataTable caption="Change: each field before and after" columns={COLUMNS} rows={changes} getRowKey={(change) => change.field} density="compact" empty={{ title: 'No fields', text: 'No field was recorded.' }} />
    </Section>
  );
}

/** Every other recorded fact of the entry as label + value rows (the client's address and browser, a note). */
export function recordedFacts(details: EntryDetails): RecordFact[] {
  return details.facts.map((fact) => ({ label: fact.label, value: isInlineImage(fact.value) ? valueCell(fact.value) : detailText(fact.value) }));
}
