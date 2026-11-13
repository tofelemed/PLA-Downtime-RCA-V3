export const CLOSE_SECTIONS = [
  { value: 'overview', label: 'Overview' },
  { value: 'periods', label: 'Periods' },
  { value: 'days', label: 'Days' },
  { value: 'proposals', label: 'Proposals' },
  { value: 'exceptions', label: 'Exceptions' },
  { value: 'history', label: 'History' },
] as const;

export type CloseSection = typeof CLOSE_SECTIONS[number]['value'];

export function closeSection(value: string | null): CloseSection {
  return CLOSE_SECTIONS.find((section) => section.value === value)?.value ?? 'overview';
}

/** Change one query key without discarding month, section or other caller context. */
export function closeSearch(params: URLSearchParams, key: 'month' | 'section', value: string): URLSearchParams {
  const next = new URLSearchParams(params);
  next.set(key, value);
  return next;
}

/** The address of a section's link: `?…` with every other key kept (month, unit, problem, source). */
export function sectionSearch(params: URLSearchParams, section: CloseSection): string {
  return `?${closeSearch(params, 'section', section).toString()}`;
}

/** The foot strip's forward link (page 37 ruling 5): the next section in tab order; none after History. */
export function nextSectionOf(section: CloseSection, params: URLSearchParams): { to: { search: string }; label: string } | undefined {
  const index = CLOSE_SECTIONS.findIndex((item) => item.value === section);
  const next = CLOSE_SECTIONS[index + 1];
  return next ? { to: { search: sectionSearch(params, next.value) }, label: next.label } : undefined;
}
