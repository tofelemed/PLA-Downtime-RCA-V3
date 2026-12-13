import type { PlantTotalV2View } from '@/api/v2/types/loss-statement';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { StatusIcon } from '@/lib/icons';
import { feedsText, leftOutText, plantTotalText } from '../model/plant-total-text';
import { NoticesGlyph } from './notices-glyph';

export interface PlantTotalNoteProps {
  plantTotal: PlantTotalV2View | null | undefined;
  units: ReadonlyArray<{ id: string; code: string }>;
}

/** The same note as a card's "!" after its title (owner P01 D4), one hover line; nothing when it has nothing to say. */
export function PlantTotalGlyph(props: PlantTotalNoteProps) {
  const text = plantTotalText(props.plantTotal, props.units);
  return text ? <WarnGlyph text={text} testId="plant-total-note" /> : null;
}

/**
 * A card's ONE "!" (owner 13 Dec 2026, round 2): the card's own notices, then the plant-total note, each on its own
 * hover line; nothing when there is none.
 */
export function PlantTotalNotices({ lines, testId, ...props }: PlantTotalNoteProps & { lines: readonly string[]; testId?: string }) {
  const text = plantTotalText(props.plantTotal, props.units);
  return <NoticesGlyph lines={text ? [...lines, text] : lines} testId={testId} />;
}

/**
 * F01 (5.7b): which units a total adds and which it leaves out — those upstream because a downstream unit already
 * shows their loss — once beside the total; a warning line per counted unit that feeds another counted unit (S-c),
 * where a loss may count twice. Nothing when no unit is left out and no counted unit feeds another.
 */
export function PlantTotalNote({ plantTotal, units }: PlantTotalNoteProps) {
  if (!plantTotal) return null;
  const { leftOutUnitIds, countedFeedsCounted } = plantTotal;
  if (leftOutUnitIds.length === 0 && countedFeedsCounted.length === 0) return null;
  const codeOf = (id: string) => units.find((unit) => unit.id === id)?.code ?? id;
  const names = (ids: readonly string[]) => ids.map(codeOf).join(', ');
  const Warning = StatusIcon.warning;
  return (
    <div className="space-y-1 text-xs text-muted-foreground" data-testid="plant-total-note">
      {leftOutUnitIds.length > 0 && <p>{leftOutText(plantTotal, names)}</p>}
      {countedFeedsCounted.map((id) => (
        <p key={id} className="flex items-center gap-1 text-warning">
          <Warning aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>{feedsText(codeOf(id))}</span>
        </p>
      ))}
    </div>
  );
}
