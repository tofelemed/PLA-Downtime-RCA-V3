import { EmptyMessage } from '@/features/ux-kit/data-table/data-table-states';

/** The centred empty state of a per-unit card before a unit is chosen (inside the card: no frame of its own). */
export function ChooseUnitEmpty({ what }: { what: string }) {
  return (
    <div className="py-8" data-testid="choose-unit-empty">
      <EmptyMessage empty={{ title: 'No unit chosen', text: `Choose a unit to see its ${what}.` }} />
    </div>
  );
}
