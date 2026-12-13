import type { PlantTotalV2View } from '@/api/v2/types/loss-statement';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { StatusIcon } from '@/lib/icons';
import { NoticesGlyph } from './notices-glyph';

export interface PlantTotalNoteProps {
  plantTotal: PlantTotalV2View | null | undefined;
  units: ReadonlyArray<{ id: string; code: string }>;
}

const verb = (ids: readonly string[], one: string, many: string) => (ids.length === 1 ? one : many);

/**
 * The left-out sentence (fix wave 8): "feeds" only for units upstream of a counted unit in the flow map (their loss
 * shows downstream); a downstream or unconnected unit is only "not added".
 */
function leftOutText(plantTotal: PlantTotalV2View, names: (ids: readonly string[]) => string): string {
  const upstream = new Set(plantTotal.upstreamUnitIds ?? []);
  const feeding = plantTotal.leftOutUnitIds.filter((id) => upstream.has(id));
  const others = plantTotal.leftOutUnitIds.filter((id) => !upstream.has(id));
  const them = plantTotal.countedUnitIds.length === 1 ? 'it' : 'them';
  return [
    `Plant total counts ${names(plantTotal.countedUnitIds)}.`,
    feeding.length > 0 && `${names(feeding)} ${verb(feeding, 'feeds', 'feed')} ${them} and ${verb(feeding, 'is', 'are')} not added.`,
    others.length > 0 && `${names(others)} ${verb(others, 'is', 'are')} not added.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** "EXT1 feeds another counted unit: check 'Counts in plant total'." — the warning of a counted unit that feeds another (S-c). */
const feedsText = (code: string) => `${code} feeds another counted unit: check 'Counts in plant total'.`;

/** The whole note as one line: the left-out sentence, then each feeding unit's warning; null when there is nothing to say. */
function plantTotalText({ plantTotal, units }: PlantTotalNoteProps): string | null {
  if (!plantTotal) return null;
  const { leftOutUnitIds, countedFeedsCounted } = plantTotal;
  if (leftOutUnitIds.length === 0 && countedFeedsCounted.length === 0) return null;
  const codeOf = (id: string) => units.find((unit) => unit.id === id)?.code ?? id;
  const names = (ids: readonly string[]) => ids.map(codeOf).join(', ');
  return [leftOutUnitIds.length > 0 ? leftOutText(plantTotal, names) : null, ...countedFeedsCounted.map((id) => feedsText(codeOf(id)))].filter(Boolean).join(' ');
}

/** The same note as a card's "!" after its title (owner P01 D4), one hover line; nothing when it has nothing to say. */
export function PlantTotalGlyph(props: PlantTotalNoteProps) {
  const text = plantTotalText(props);
  return text ? <WarnGlyph text={text} testId="plant-total-note" /> : null;
}

/**
 * A card's ONE "!" (owner 13 Dec 2026, round 2): the card's own notices, then the plant-total note, each on its own
 * hover line; nothing when there is none.
 */
export function PlantTotalNotices({ lines, testId, ...props }: PlantTotalNoteProps & { lines: readonly string[]; testId?: string }) {
  const text = plantTotalText(props);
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
