import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { WarningNote } from '@/features/ux-kit/report-look';

/**
 * Under the band on a declared accounting unit whose loss accounting policy takes the target from the OT system (page
 * 34 ruling 15; DECISIONS 2026-10-27 D1): the plan's target is not the accounting target. Page 11's declared note look;
 * nothing on computed units, with `targetSource = plan`, or while the policy loads.
 */
export function DeclaredTargetNote({ unitId }: { unitId: string }) {
  const mode = useLossAccountingMode(unitId);
  if (!mode.isDeclared || mode.targetSource !== 'declared') return null;
  return (
    <WarningNote lead="Declared unit:" testId="declared-target-note">
      period accounting takes the planned figure the OT system declares, not this plan’s target.
    </WarningNote>
  );
}
