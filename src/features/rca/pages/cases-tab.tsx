import { Button } from '@/features/ux-kit/controls/button';
import type { DataTableEmpty } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import type { FilterUpdate } from '@/features/ux-kit/use-latest-search-params';
import { hasCaseFilters, type CaseListFilters } from '../model/case-filters';
import { CaseFilters } from './case-filters';
import { CaseKpis } from './case-kpis';
import { CaseTable } from './case-table';

export interface CasesTabProps {
  filters: CaseListFilters;
  onChange: (next: FilterUpdate<CaseListFilters>) => void;
  onClear: () => void;
  /** the header unit (owner P03 D3): the KPI cards and the list follow it; null = the whole plant */
  unitId: string | null;
}

/** Without a filter the list is empty because there is none yet, so nothing to clear (ruling 18). */
function emptyOf(filters: CaseListFilters, onClear: () => void): DataTableEmpty {
  if (!hasCaseFilters(filters)) return { title: 'No investigations', text: 'No investigations yet.' };
  return {
    title: 'No investigations',
    text: 'No investigation matches these filters.',
    action: (
      <Button variant="secondary" size="sm" onClick={onClear}>
        Clear filters
      </Button>
    ),
  };
}

/**
 * The Investigations tab (owner P03 D1–D3): the six KPI cards, then the "Investigations" card with its filters in the
 * head and the table; both follow the header unit. The status chips and the card's "?" are gone (the Status filter keeps
 * the per-status choice).
 */
export function CasesTab({ filters, onChange, onClear, unitId }: CasesTabProps) {
  return (
    <div className="space-y-4">
      <CaseKpis unitId={unitId} />
      <Section framed title="Investigations" filters={<CaseFilters value={filters} onChange={onChange} />}>
        <CaseTable filters={filters} unitId={unitId} empty={emptyOf(filters, onClear)} />
      </Section>
    </div>
  );
}
