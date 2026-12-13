import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';

/** The one line of the declared unit's "!". */
export const DECLARED_TARGET_TEXT = 'Declared unit: period accounting takes the planned figure the OT system declares, not this plan’s target.';

/**
 * After the plan page's title on a declared accounting unit whose loss accounting policy takes the target from the OT
 * system (page 34 ruling 15; DECISIONS 2026-10-27 D1): the plan's target is not the accounting target. A "!" with its
 * one line on hover (owner P01 D4), not a full-width row; nothing on computed units, with `targetSource = plan`, or
 * while the policy loads.
 */
export function DeclaredTargetNote({ unitId }: { unitId: string }) {
  const mode = useLossAccountingMode(unitId);
  if (!mode.isDeclared || mode.targetSource !== 'declared') return null;
  return <WarnGlyph text={DECLARED_TARGET_TEXT} testId="declared-target-note" />;
}
