import type { VerificationOutcomeView } from '@/api/v2/types/stop-coding';
import { plural } from '@/features/ux-kit/format/plural';

/**
 * What a bulk verification did, from the server's own split: "N verified" for stops only, "1 loss event and N stops
 * verified" when it verified declared production loss events too; then the skipped count with the reasons.
 */
export function verifyOutcomeText(outcome: VerificationOutcomeView, number: (value: number) => string): string {
  const { stops, lossEvents } = outcome.doneByKind;
  const done =
    lossEvents > 0
      ? `${plural(lossEvents, 'loss event', 'loss events', number)}${stops > 0 ? ` and ${plural(stops, 'stop', 'stops', number)}` : ''} verified`
      : `${number(outcome.done.length)} verified`;
  const skipped = outcome.skipped.length;
  return skipped > 0 ? `${done}, ${number(skipped)} skipped (not coded, already verified or coded by you)` : done;
}
