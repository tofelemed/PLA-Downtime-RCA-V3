/** One tab of an Integration page's tab row: a link that carries only its own `tab` (page 56 ruling 2). */
export interface TabLink {
  key: string;
  label: string;
  to: string;
  testId: string;
}

/** The tab after `current` for the foot strip ("Next: Rejected messages →"); none after the last. */
export function nextTabOf(tabs: readonly TabLink[], current: string): TabLink | undefined {
  const index = tabs.findIndex((tab) => tab.key === current);
  return index >= 0 ? tabs[index + 1] : undefined;
}
