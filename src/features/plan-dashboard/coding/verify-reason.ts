import type { CodingGateView } from '@/api/v2/types/stop-coding';
import { plural } from '@/features/ux-kit/format/plural';

/**
 * Why "Verify this shift's stops" is unavailable (QA planning, disabled buttons give reasons; re-test N8):
 * a shift is verified once every stop is coded — while any stop is uncoded the supervisor codes it first
 * (the server never verifies an uncoded stop: NOT_CODED). Otherwise nothing waits because every coded stop
 * is verified; on a declared period the gate counts the day's production loss events (page 10 ruling 21).
 * Null while coded stops wait for verification. On a declared period the text names loss events, not stops.
 */
export function verifyBlockedReason(
  gate: Pick<CodingGateView, 'uncoded' | 'verification'>,
  formatCount?: (value: number) => string,
  declared = false,
): string | null {
  const subject = declared ? { one: 'loss event', many: 'loss events' } : { one: 'stop', many: 'stops' };
  const why = `only ${subject.many} with a reason or “investigation pending” are verified.`;
  if (gate.uncoded === 1) return `Code the ${subject.one} first: ${why}`;
  if (gate.uncoded > 1) return `Code the ${plural(gate.uncoded, `uncoded ${subject.one}`, `uncoded ${subject.many}`, formatCount)} first: ${why}`;
  if (gate.verification.unverified > 0) return null;
  return declared ? 'Every production loss event of this day is already verified.' : 'Every coded stop of this shift is already verified.';
}
