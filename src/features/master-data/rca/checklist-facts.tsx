import type { VerificationChecklistView } from '../api/master-data-types';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { FactsList } from './facts-list';

/** A checklist's details for readers and retired checklists (page 54): the fields and its numbered items as text; the name is the band's and the title's, the color is not shown (Ask 54.3). */
export function ChecklistFacts({ checklist }: { checklist: VerificationChecklistView }) {
  const { number } = useNumberFormat();
  const items = checklist.items.length ? (
    <ol className="space-y-0.5">
      {checklist.items.map((item, index) => (
        <li key={`${index}-${item}`}>
          {number(index + 1)}. {item}
        </li>
      ))}
    </ol>
  ) : (
    'No items'
  );
  return (
    <FactsList
      testId="checklist-facts"
      framed={false}
      facts={[
        { label: 'Code', value: <span className="font-mono">{checklist.code}</span> },
        { label: 'Description', value: checklist.description || 'Not stated' },
        { label: 'Badge color', value: 'Not shown: colors come from the Traverse design system.' },
        { label: 'Items', value: items },
      ]}
    />
  );
}
