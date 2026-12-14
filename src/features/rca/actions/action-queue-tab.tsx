import { useCallback } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { useHeaderUnitSync } from '@/features/pla-analytics/hooks/use-header-unit-sync';
import { Button } from '@/features/ux-kit/controls/button';
import { Section } from '@/features/ux-kit/page-layout';
import type { FilterUpdate } from '@/features/ux-kit/use-latest-search-params';
import { ANY, DEFAULT_ACTION_FILTERS, toActionQuery, type ActionQueueFilters } from '../model/action-queue-filters';
import { ACTION_STATUS_VALUES, actionStatusWord, unitSummary } from '../model/list-band-summary';
import { useUnitNames } from '../use-unit-names';
import { ActionQueueTable } from './action-queue-table';

function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(value) => onChange(value === true)} />
      <Label htmlFor={id} className="whitespace-nowrap text-[13px] font-normal">
        {label}
      </Label>
    </div>
  );
}

export interface ActionQueueTabProps {
  filters: ActionQueueFilters;
  /** the whole next filters, or an updater of the latest ones (filter race) */
  onChange: (next: FilterUpdate<ActionQueueFilters>) => void;
}

/** The Actions card's filters in its head: Unit (following the header unit, owner P03 D3), Status, Mine, Overdue, Effectiveness pending. */
function ActionFilters({ filters, onChange }: ActionQueueTabProps) {
  const { units, unitName } = useUnitNames();
  const set = (patch: Partial<ActionQueueFilters>) => onChange((current) => ({ ...current, ...patch }));
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2" role="group" aria-label="Action filters" data-testid="action-filters">
      <BandSelect id="action-unit" label="Unit" value={filters.unitId} options={[ANY, ...units.map((unit) => unit.id)]} labelOf={(id) => unitSummary(id, unitName)} onChange={(unitId) => set({ unitId })} widthClass="w-auto" />
      <BandSelect id="action-status" label="Status" value={filters.status} options={ACTION_STATUS_VALUES} labelOf={actionStatusWord} onChange={(status) => set({ status })} widthClass="w-auto" />
      <Toggle id="action-mine" label="Mine" checked={filters.mine} onChange={(mine) => set({ mine })} />
      <Toggle id="action-overdue" label="Overdue" checked={filters.overdue} onChange={(overdue) => set({ overdue })} />
      <Toggle id="action-effectiveness" label="Effectiveness pending" checked={filters.effectivenessPending === true} onChange={(effectivenessPending) => set({ effectivenessPending })} />
    </div>
  );
}

/**
 * F-7: the "Actions" tab of `/rca` (owner P03 D1, D3): one "Actions" card with its filters in the head — the unit follows
 * the header unit live and stays editable — and the shared action table. The server filters.
 */
export function ActionQueueTab({ filters, onChange }: ActionQueueTabProps) {
  const onUnits = useCallback((unitIds: string[]) => onChange((current) => ({ ...current, unitId: unitIds[0] ?? ANY })), [onChange]);
  useHeaderUnitSync(filters.unitId !== ANY, onUnits);
  return (
    <div data-testid="action-queue">
      <Section framed title="Actions" filters={<ActionFilters filters={filters} onChange={onChange} />}>
        <ActionQueueTable
          filters={toActionQuery(filters)}
          empty={{
            title: 'No actions',
            text: filters.mine ? 'You own no action that matches these filters.' : 'No action matches these filters.',
            action: (
              <Button variant="secondary" size="sm" onClick={() => onChange(DEFAULT_ACTION_FILTERS)}>
                Reset filters
              </Button>
            ),
          }}
        />
      </Section>
    </div>
  );
}
