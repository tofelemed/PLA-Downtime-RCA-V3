import type { RcaTemplateView, VerificationChecklistView } from '../api/master-data-types';
import { VERIFICATION_CHECKLISTS } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { FactsList } from './facts-list';

/** A template's details for readers and retired templates: category, description and its checklists by name, absence words (page 54). */
export function TemplateFacts({ template }: { template: RcaTemplateView }) {
  const checklists = useRecordLookup<VerificationChecklistView>(VERIFICATION_CHECKLISTS, { status: 'all', sort: 'name' });
  // a retired checklist is marked (page 54 W16); the name is the title's and the band's
  const names = checklists.items.filter((checklist) => template.checklistIds.includes(checklist.id)).map((checklist) => (checklist.isActive ? checklist.name : `${checklist.name} (retired)`));
  return (
    <FactsList
      testId="template-facts"
      framed={false}
      facts={[
        { label: 'Category', value: template.category ?? 'Not set' },
        { label: 'Description', value: template.description || 'Not stated' },
        { label: 'Verification checklists', value: names.length ? names.join(', ') : 'None' },
      ]}
    />
  );
}
