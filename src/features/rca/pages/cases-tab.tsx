import { Button } from '@/components/ui/button';
import { PageFootStrip } from '@/features/ux-kit/band';
import type { DataTableEmpty } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import type { FilterUpdate } from '@/features/ux-kit/use-latest-search-params';
import { filtersOfChip, hasCaseFilters, type CaseListFilters } from '../model/case-filters';
import { casesHelp } from '../model/list-help';
import { CaseFiltersBar } from './case-filters-bar';
import { CaseSummary } from './case-summary';
import { CaseTable } from './case-table';

export interface CasesTabProps {
  filters: CaseListFilters;
  onChange: (next: FilterUpdate<CaseListFilters>) => void;
  onClear: () => void;
}

/** Without a filter the list is empty because there is none yet, so nothing to clear (ruling 18). */
function emptyOf(filters: CaseListFilters, onClear: () => void): DataTableEmpty {
  if (!hasCaseFilters(filters)) return { title: 'No investigations', text: 'No investigations yet.' };
  return {
    title: 'No investigations',
    text: 'No investigation matches these filters.',
    action: (
      <Button variant="outline" size="sm" onClick={onClear}>
        Clear filters
      </Button>
    ),
  };
}

/**
 * The Investigations tab (page 18): the band, one titleless card with the counts in its head and one help button
 * (rulings 7–9), and the foot strip to Actions at its defaults (ruling 19).
 */
export function CasesTab({ filters, onChange, onClear }: CasesTabProps) {
  return (
    <>
      <CaseFiltersBar value={filters} onChange={onChange} />
      <Section framed titleHidden title="Investigations" help={casesHelp()} titleAside={<CaseSummary filters={filters} onPick={(chip) => onChange(filtersOfChip(chip))} />}>
        <CaseTable filters={filters} empty={emptyOf(filters, onClear)} />
      </Section>
      <PageFootStrip next={{ to: '/rca?tab=actions', label: 'Actions' }} />
    </>
  );
}
