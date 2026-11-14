import { StatusBadge } from './status-badge';
import { toneIcon } from './status-tone';

/**
 * The version that applies now, marked "In force" in the success tone with its glyph (pages 43–63 C-2, X-4), beside the
 * version's state badge. Show it only from the server's own mark (`inForce`), never worked out in the browser.
 */
export function InForceBadge() {
  return (
    <StatusBadge tone="success" icon={toneIcon('success')} data-testid="in-force">
      In force
    </StatusBadge>
  );
}
