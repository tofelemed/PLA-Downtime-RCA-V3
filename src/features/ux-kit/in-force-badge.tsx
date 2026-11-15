import { StatusBadge } from './status-badge';
import { toneIcon } from './status-tone';

/**
 * The version that applies now, marked "In force" in the success tone with its glyph (pages 43–63 C-2, X-4). Show it
 * only from the server's own mark (`inForce`), never worked out in the browser. Where a state badge would stand beside
 * it, it takes that badge's place (UI review 51.4): `state` keeps the version's state token in `data-state` for tests.
 */
export function InForceBadge({ state }: { state?: string }) {
  return (
    <StatusBadge tone="success" icon={toneIcon('success')} data-testid="in-force" data-state={state}>
      In force
    </StatusBadge>
  );
}
