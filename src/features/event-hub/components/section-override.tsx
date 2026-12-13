import { Button } from '@/features/ux-kit/controls/button';
import type { SourceOverrides } from '../hooks/use-source-overrides';
import { OVERRIDABLE_FORM_FIELDS, ownedFieldsOf } from '../model/source-ownership';

const namesOf = (fields: readonly string[]) => fields.map((field) => OVERRIDABLE_FORM_FIELDS[field] ?? field).join(', ');

/** The Override button's hover: what it unlocks, from which source, and what is already overridden. */
function overrideTitle(owned: readonly string[], overrides: SourceOverrides): string {
  const overridden = owned.filter((field) => overrides.overridden.has(field));
  const unlock = `Unlock ${namesOf(owned)} (from ${overrides.source})`;
  return overridden.length > 0 ? `${unlock} · already overridden: ${namesOf(overridden)}` : unlock;
}

/**
 * The one Override of a section (owner 13 Dec 2026): at the right end of the section's label, the label's size, no
 * words beside it; it unlocks every field of the section the source owns. Gone once they are all unlocked.
 */
export function SectionOverride({ fields, overrides }: { fields: readonly string[]; overrides: SourceOverrides }) {
  const owned = ownedFieldsOf(overrides, fields);
  const locked = owned.filter((field) => !overrides.isUnlocked([field]));
  if (locked.length === 0) return null;
  return (
    <Button type="button" size="sm" variant="secondary" title={overrideTitle(owned, overrides)} onClick={() => overrides.unlock(owned)} data-testid="source-override">
      Override
    </Button>
  );
}
