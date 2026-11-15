import { InForceBadge } from './in-force-badge';
import { labelOf, VERSION_STATE_LABELS, VERSION_STATE_TONES } from './labels';
import { StatusBadge } from './status-badge';
import { toneIcon, toneOf } from './status-tone';

/** Plan, profile, rate, FX and calendar version states (calendars are published, not approved). */
const STATE_LABELS: Readonly<Record<string, string>> = { ...VERSION_STATE_LABELS, published: 'Published' };

export interface VersionStateBadgeProps {
  state: string;
  /**
   * opt-in (X-4 lists, UI review 51.4): the server's `inForce` mark. When it is set, "In force" takes the state badge's
   * place, since the server marks in force only an approved or published version that applies now; each fact once
   */
  inForce?: boolean;
}

/** A version state as tone, glyph and word (page 9 ruling 13; neutral states have no glyph); the token stays in `data-state` for tests. */
export function VersionStateBadge({ state, inForce = false }: VersionStateBadgeProps) {
  if (inForce) return <InForceBadge state={state} />;
  const tone = toneOf(VERSION_STATE_TONES, state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="version-state" data-state={state}>
      {labelOf(STATE_LABELS, state)}
    </StatusBadge>
  );
}
