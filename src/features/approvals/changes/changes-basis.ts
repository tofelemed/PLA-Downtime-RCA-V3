import type { ApprovalChangeField, ApprovalChanges } from '@/api/v2/types/approvals';
import { usdEntries } from '@/features/ux-kit/format/money-format';

/** Money fields of one figure: only the US dollar entry is shown (owner decision 9; stored history may still hold IRR). */
function inUsd(fields: readonly ApprovalChangeField[]): ApprovalChangeField[] {
  const groups = new Map<string, ApprovalChangeField[]>();
  fields.forEach((field) => field.group && groups.set(field.group, [...(groups.get(field.group) ?? []), field]));
  const shown = new Set([...groups.values()].flatMap((group) => usdEntries(group, (f) => f.currency)));
  return fields.filter((field) => !field.group || shown.has(field));
}

/**
 * Fields another part of the page states (UI review 42.8–42.10): an RCA closure's investigation is the page title, its
 * state the badge beside it, and who asked and when the decision card's facts.
 */
const SHOWN_ELSEWHERE: Readonly<Record<string, readonly string[]>> = {
  'rca-closure': ['title', 'status', 'closureRequestedBy', 'closureRequestedAt'],
};

/** The rows the table may show: in US dollars, without the facts stated elsewhere on the page. */
export function shownFields(view: ApprovalChanges): ApprovalChangeField[] {
  const elsewhere = SHOWN_ELSEWHERE[view.kind] ?? [];
  return inUsd(view.fields).filter((field) => !elsewhere.includes(field.key));
}

/**
 * The comparison in a few words (the table's column heads name the versions): "Closure request", "New record" (or
 * "First version" once decided), "Side by side", "No field changes", "2 fields change".
 */
export function changesBasis(view: ApprovalChanges, decided: boolean): string {
  if (view.kind === 'rca-closure') return 'Closure request';
  if (view.mode === 'full') return decided ? 'First version' : 'New record';
  if (view.mode === 'compare') return 'Side by side';
  const changed = shownFields(view).filter((field) => field.changed).length;
  if (changed === 0) return 'No field changes';
  return `${changed} field${changed === 1 ? ' changes' : 's change'}`;
}
