import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { DECLARED_NOT_AVAILABLE } from '../model/declared-access';

/**
 * Under a table whose capacity columns left on a declared plant (owner D22, page 40 Ask 1, ruling 21): the shared
 * not-available line once, led by the columns it replaces ("Capacity · Not available: …").
 */
export function CapacityUnavailableNote({ columns }: { columns: string }) {
  return (
    <p className="text-xs text-muted-foreground" data-testid="capacity-unavailable">
      {columns} · {DECLARED_NOT_AVAILABLE}
    </p>
  );
}

/** The same line as the card's "!" after its title (owner P01 D4): "Capacity · Not available: …". */
export function CapacityUnavailableGlyph({ columns }: { columns: string }) {
  return <WarnGlyph text={`${columns} · ${DECLARED_NOT_AVAILABLE}`} testId="capacity-unavailable" />;
}
