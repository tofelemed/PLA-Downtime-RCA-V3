import type { CodingGateView } from '@/api/v2/types/stop-coding';
import type { StatusTone } from '@/features/ux-kit/status-tone';

export interface GateWording {
  unit: { one: string; many: string };
  noReason: string;
  verifyButton: string;
}

const STOPS: GateWording = {
  unit: { one: 'stop', many: 'stops' },
  noReason: 'neither a reason nor “investigation pending”',
  verifyButton: 'Verify this shift’s stops',
};

const DECLARED: GateWording = {
  unit: { one: 'loss event', many: 'loss events' },
  noReason: 'The day’s loss event has no reason',
  verifyButton: 'Verify this day’s loss coding',
};

/** The coding gate's words for the accounting basis; in declared mode the gate counts production loss events, not stops. */
export function gateWording(declared: boolean): GateWording {
  return declared ? DECLARED : STOPS;
}

/** What a blocking gate holds back: the period's submission or the day's certification. */
export type GateBlocks = 'submission' | 'certification';

/**
 * The verdict alone, beside a title that already names the coding (UI review 10.5): "Complete", "Incomplete — submission
 * is blocked" (or "certification is blocked" for the day), "Incomplete — shown as a warning".
 */
export function gateVerdictWord(gate: Pick<CodingGateView, 'passes' | 'mode'>, blocks: GateBlocks = 'submission'): string {
  if (gate.passes) return 'Complete';
  return gate.mode === 'block' ? `Incomplete — ${blocks} is blocked` : 'Incomplete — shown as a warning';
}

/** The verdict's tone: complete success, a warning-mode gap warning, a blocking gap danger (ruling 21). */
export function gateVerdictTone(gate: Pick<CodingGateView, 'passes' | 'mode'>): StatusTone {
  if (gate.passes) return 'success';
  return gate.mode === 'block' ? 'danger' : 'warning';
}
