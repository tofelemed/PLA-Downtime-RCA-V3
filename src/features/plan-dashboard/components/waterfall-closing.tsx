import type { WaterfallView } from '@/api/v2/types/period-overview';
import { humanize } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';

/** "Closes to actual" (success) or "Does not close" (danger), tone, glyph and word: the server's check (ruling 19). */
export function ClosingBadge({ closes }: { closes: boolean }) {
  const tone = closes ? 'success' : 'danger';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="waterfall-closes">
      {closes ? 'Closes to actual' : 'Does not close — check the product parts left out'}
    </StatusBadge>
  );
}

/** The parts of the period the server left out of the waterfall, as one line for the card's "!"; null when none. */
export function waterfallExcludedText(data: WaterfallView): string | null {
  if (data.excluded.length === 0) return null;
  return `Waterfall totals are incomplete: product parts left out (${data.excluded.map((e) => humanize(e.reason).toLowerCase()).join(', ')}).`;
}
