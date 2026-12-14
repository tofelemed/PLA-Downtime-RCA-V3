import type { RcaTemplateView, VerificationChecklistView } from '../api/master-data-types';
import { VERIFICATION_CHECKLISTS } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { RecordFacts } from '../plant-equipment/record-facts';

/** A template's details as label + value rows (owner 14 Dec 2026): category, its checklists by name, the description. */
export function TemplateFacts({ template }: { template: RcaTemplateView }) {
  const checklists = useRecordLookup<VerificationChecklistView>(VERIFICATION_CHECKLISTS, { status: 'all', sort: 'name' });
  // a retired checklist is marked (page 54 W16); the name is the title's
  const names = checklists.items.filter((checklist) => template.checklistIds.includes(checklist.id)).map((checklist) => (checklist.isActive ? checklist.name : `${checklist.name} (retired)`));
  return (
    <RecordFacts
      testId="template-facts"
      facts={[
        { label: 'Category', value: template.category ?? '' },
        { label: 'Checklists', value: names.length ? names.join(', ') : 'None' },
        { label: 'Description', value: template.description ?? '', wide: true },
      ]}
    />
  );
}
