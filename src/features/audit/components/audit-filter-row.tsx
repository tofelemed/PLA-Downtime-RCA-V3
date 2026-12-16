import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { FilterSelect, type FilterOption } from '@/features/admin/shared/filter-select';
import { ControlPlaceProvider } from '@/features/ux-kit/controls/control-place';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import type { AuditUrlFilters } from '../model/audit-filters';

export interface AuditFilterRowProps {
  values: AuditUrlFilters;
  users: readonly FilterOption[];
  actions: readonly FilterOption[];
  entities: readonly FilterOption[];
  onChange: (patch: Partial<AuditUrlFilters>) => void;
}

/**
 * The entry list's filters in one left-aligned row inside the Entry list card, above the table (owner 14 + 16 Dec 2026:
 * more than three filters → one row, search first, widths fit their content, card-head size): search, User, Action,
 * Record, the sign-ins switch. The window is the header's.
 */
export function AuditFilterRow({ values, users, actions, entities, onChange }: AuditFilterRowProps) {
  const switchId = useId();
  return (
    <ControlPlaceProvider place="card">
      <div role="group" aria-label="Entry filters" className="flex flex-wrap items-center gap-2" data-testid="audit-filters">
      <DebouncedSearchInput className="max-w-none sm:w-56" label="Search actions, records and details" placeholder="Search entries" value={values.q} onChange={(q) => onChange({ q })} />
      <FilterSelect label="User" className="sm:w-auto sm:min-w-36" value={values.user} options={users} onChange={(user) => onChange({ user })} />
      <FilterSelect label="Action" className="sm:w-auto sm:min-w-32" value={values.action} options={actions} onChange={(action) => onChange({ action })} />
      <FilterSelect label="Record" className="sm:w-auto sm:min-w-32" value={values.entity} options={entities} onChange={(entity) => onChange({ entity })} />
      <div className="flex min-h-7 items-center gap-2">
        <Switch id={switchId} checked={values.signins === '1'} onCheckedChange={(on) => onChange({ signins: on ? '1' : '' })} />
        <Label htmlFor={switchId} className="text-xs font-normal">
          Include sign-ins and views
        </Label>
      </div>
      </div>
    </ControlPlaceProvider>
  );
}
