import type { VerificationChecklistView } from '../api/master-data-types';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { RecordFacts } from '../plant-equipment/record-facts';

/** A checklist's details as label + value rows (owner 14 Dec 2026): code and description; the name is the title's. */
export function ChecklistFacts({ checklist }: { checklist: VerificationChecklistView }) {
  return (
    <RecordFacts
      testId="checklist-facts"
      facts={[
        { label: 'Code', value: checklist.code, mono: true },
        { label: 'Description', value: checklist.description ?? '', wide: true },
      ]}
    />
  );
}

/** The checks in the order they are asked, numbered in the plant's digits. */
export function ChecklistItemList({ items }: { items: readonly string[] }) {
  const { number } = useNumberFormat();
  if (items.length === 0) return <p className="text-[13px] text-muted-foreground">No items</p>;
  return (
    <ol className="space-y-1 text-[13px]" data-testid="checklist-items">
      {items.map((item, index) => (
        <li key={`${index}-${item}`}>
          {number(index + 1)}. {item}
        </li>
      ))}
    </ol>
  );
}
