import type { ReactNode } from 'react';
import { INTEGRATION_TONES } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import type { Tone } from '../model/job-states';

/** Console health badge: `ok / busy / idle / warning / error` on the shared tones with their glyph; the text says the state. */
export function ToneBadge({ tone, children, testId }: { tone: Tone; children: ReactNode; testId?: string }) {
  const shared = toneOf(INTEGRATION_TONES, tone);
  return (
    <StatusBadge tone={shared} icon={toneIcon(shared)} data-testid={testId} data-tone={tone}>
      {children}
    </StatusBadge>
  );
}
