import { NAVIGATION_ITEMS, sidebarNameOf } from '@/features/auth/navigation-items';
import { SETUP_PHASES, setupStep, type SetupPhase, type SetupPhaseId } from './setup-steps';

export const GUIDE_PATH = '/equipment-setup';
/** The menu section of pages 43–55 (C-1). */
export const GUIDE_EYEBROW = 'Configuration';
export const GUIDE_DENIED = 'Your current role cannot access the equipment setup guide.';

/** The guide's title: its sidebar entry's name, "Setup guide" (owner 14 Dec 2026). */
export function guideTitle(): string {
  const item = NAVIGATION_ITEMS.find((candidate) => candidate.href === GUIDE_PATH);
  if (!item) throw new Error(`No menu page at ${GUIDE_PATH}`);
  return sidebarNameOf(item);
}

const withUnit = (path: string, unitId: string) => (unitId ? `${path}?unitId=${encodeURIComponent(unitId)}` : path);

/** The guide's landing, keeping the chosen unit (`?unitId=`). */
export const guidePath = (unitId: string) => withUnit(GUIDE_PATH, unitId);

/** A phase's sub page (owner 14 Dec 2026), keeping the chosen unit. */
export const phasePath = (phase: SetupPhaseId, unitId: string) => withUnit(`${GUIDE_PATH}/phase/${phase}`, unitId);

/** The phase a key of the address names; null for an unknown key. */
export function phaseOfKey(key: string | null | undefined): SetupPhase | null {
  return SETUP_PHASES.find((phase) => phase.id === key) ?? null;
}

/** The phase's 1-based place in the guide. */
export const phaseNumber = (phase: SetupPhase) => SETUP_PHASES.indexOf(phase) + 1;

/** The phase a step belongs to. */
export const phaseOfStep = (stepId: string): SetupPhase => phaseOfKey(setupStep(stepId).phase) ?? SETUP_PHASES[0];
