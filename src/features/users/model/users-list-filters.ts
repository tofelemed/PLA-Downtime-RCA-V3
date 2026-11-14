import type { UserFilters } from '@/api/v2/queries/administration-users';
import { ALL, optionsOf, type FilterOption } from '@/features/admin/shared/filter-select';
import { SCOPE_ROLE_LABELS } from '@/features/ux-kit/labels';

/** The users list's URL keys and their defaults: `q`, `role` (a plant role), `status` (page 60 ruling 3). */
export const USERS_DEFAULTS = { q: '', role: ALL, status: 'active' } as const;
export type UserUrlFilters = Record<keyof typeof USERS_DEFAULTS, string>;

/** The plant roles the table shows, under "All plant roles" (Ask 60.2: the filter reads the grants in this plant). */
export const ROLE_FILTER_OPTIONS: readonly FilterOption[] = optionsOf(SCOPE_ROLE_LABELS, 'All plant roles');

export const STATUS_OPTIONS: readonly FilterOption[] = [
  { value: 'active', label: 'Active users' },
  { value: 'inactive', label: 'Deactivated users' },
  { value: ALL, label: 'Active and deactivated' },
];

const isPlantRole = (role: string): boolean => role in SCOPE_ROLE_LABELS;
const labelIn = (options: readonly FilterOption[], value: string): string | undefined => options.find((option) => option.value === value)?.label;

/** The server's filters; a `role` key that is no plant role (an old link with a sign-in type) filters nothing. */
export function toFilters(values: UserUrlFilters): UserFilters {
  return {
    q: values.q || undefined,
    plantRoles: values.role !== ALL && isPlantRole(values.role) ? [values.role] : undefined,
    isActive: values.status === ALL ? undefined : values.status === 'active',
  };
}

/** What the band is set to, in its controls' words, for the folded band on a phone: "All plant roles · Active users · “ar”". */
export function bandSummary(values: UserUrlFilters): string {
  const role = labelIn(ROLE_FILTER_OPTIONS, values.role) ?? 'All plant roles';
  const status = labelIn(STATUS_OPTIONS, values.status) ?? 'Active users';
  const search = values.q.trim();
  return [role, status, search ? `“${search}”` : undefined].filter((part): part is string => Boolean(part)).join(' · ');
}
