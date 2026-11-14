import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { WarningNote } from '@/features/ux-kit/report-look';

/**
 * Under the band on a declared accounting unit (page 58 ruling 3; pla-sme invariant 1, DECISIONS 2026-10-27 ruling b):
 * the measured output is a stand-in only. Page 34's declared note look; nothing on computed units or while it loads.
 */
export function DeclaredUnitNote({ unitId }: { unitId: string }) {
  const mode = useLossAccountingMode(unitId);
  if (!mode.isDeclared) return null;
  return (
    <WarningNote lead="Declared unit:" testId="authority-declared-note">
      period accounting takes the actual the OT system declares. This priority gives the measured output only when that actual is missing, and the period is then flagged.
    </WarningNote>
  );
}
