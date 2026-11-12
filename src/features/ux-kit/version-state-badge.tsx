import { labelOf, VERSION_STATE_LABELS, VERSION_STATE_TONES } from './labels';
import { StatusBadge } from './status-badge';
import { toneIcon, toneOf } from './status-tone';

/** Plan, profile, rate, FX and calendar version states (calendars are published, not approved). */
const STATE_LABELS: Readonly<Record<string, string>> = { ...VERSION_STATE_LABELS, published: 'Published' };

/** A version state as tone, glyph and word (page 9 ruling 13; neutral states have no glyph); the token stays in `data-state` for tests. */
export function VersionStateBadge({ state }: { state: string }) {
  const tone = toneOf(VERSION_STATE_TONES, state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="version-state" data-state={state}>
      {labelOf(STATE_LABELS, state)}
    </StatusBadge>
  );
}
