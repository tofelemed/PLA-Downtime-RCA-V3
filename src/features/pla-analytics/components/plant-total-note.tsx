import type { PlantTotalV2View } from '@/api/v2/types/loss-statement';
import { StatusIcon } from '@/lib/icons';

export interface PlantTotalNoteProps {
  plantTotal: PlantTotalV2View | null | undefined;
  units: ReadonlyArray<{ id: string; code: string }>;
}

/**
 * F01 (5.7b): which units a total adds and which it leaves out because a downstream unit already shows their loss,
 * once beside the total; a warning line per counted unit that feeds another counted unit (S-c), where a loss may
 * count twice. Nothing when no unit is left out and no counted unit feeds another.
 */
export function PlantTotalNote({ plantTotal, units }: PlantTotalNoteProps) {
  if (!plantTotal) return null;
  const { countedUnitIds, leftOutUnitIds, countedFeedsCounted } = plantTotal;
  if (leftOutUnitIds.length === 0 && countedFeedsCounted.length === 0) return null;
  const codeOf = (id: string) => units.find((unit) => unit.id === id)?.code ?? id;
  const names = (ids: readonly string[]) => ids.map(codeOf).join(', ');
  const Warning = StatusIcon.warning;
  return (
    <div className="space-y-1 text-xs text-muted-foreground" data-testid="plant-total-note">
      {leftOutUnitIds.length > 0 && <p>{`Plant total counts ${names(countedUnitIds)}. ${names(leftOutUnitIds)} feed them and are not added.`}</p>}
      {countedFeedsCounted.map((id) => (
        <p key={id} className="flex items-center gap-1 text-warning">
          <Warning aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>{`${codeOf(id)} feeds another counted unit: check 'Counts in plant total'.`}</span>
        </p>
      ))}
    </div>
  );
}
