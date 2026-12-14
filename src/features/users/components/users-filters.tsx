import { BandSelect } from '@/features/pla-analytics/components/band-select';
import type { FilterOption } from '@/features/admin/shared/filter-select';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { ROLE_FILTER_OPTIONS, STATUS_OPTIONS, type UserUrlFilters } from '../model/users-list-filters';

export interface UsersFiltersProps {
  values: UserUrlFilters;
  onChange: (patch: Partial<UserUrlFilters>) => void;
}

const valuesOf = (options: readonly FilterOption[]) => options.map((option) => option.value);
const labelIn = (options: readonly FilterOption[]) => (value: string) => options.find((option) => option.value === value)?.label ?? value;

/**
 * The users card's filters (owner 14 Dec 2026), in its head after the title: the search first, then the plant role and
 * the status, named by their options and sized to them. The URL keys (`q`, `role`, `status`) are unchanged.
 */
export function UsersFilters({ values, onChange }: UsersFiltersProps) {
  return (
    <>
      <DebouncedSearchInput className="w-56 max-w-none" label="Search users by name or e-mail" placeholder="Search name or e-mail" value={values.q} onChange={(q) => onChange({ q })} />
      <BandSelect id="users-role" label="Role" value={values.role} options={valuesOf(ROLE_FILTER_OPTIONS)} labelOf={labelIn(ROLE_FILTER_OPTIONS)} onChange={(role) => onChange({ role })} widthClass="w-auto" />
      <BandSelect id="users-status" label="Status" value={values.status} options={valuesOf(STATUS_OPTIONS)} labelOf={labelIn(STATUS_OPTIONS)} onChange={(status) => onChange({ status })} widthClass="w-auto" />
    </>
  );
}
