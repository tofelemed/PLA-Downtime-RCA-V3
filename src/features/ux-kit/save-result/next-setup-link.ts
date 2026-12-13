import type { Capabilities } from '@/features/auth/capabilities';
import { SETUP_STEPS, canDoStep, type SetupStep } from '@/features/equipment-setup/setup-steps';
import { MASTER_DATA_SECTIONS, type MasterDataSection } from '@/features/master-data/components/master-data-sections';
import type { SaveLink } from './save-result';

export interface NextSetupLinkOptions {
  /** the production unit the user works on: unit-scoped pages open it (`?unitId=`) */
  unitId?: string;
  /** skip steps the user cannot do (a page they cannot open, or an action their roles do not allow) */
  capabilities?: Capabilities;
}

const pathOnly = (path: string) => path.split(/[?#]/)[0];
const covers = (base: string, path: string) => path === base || path.startsWith(`${base}/`);
const basePathOf = (step: SetupStep) => pathOnly(step.to({ unitId: '' }));

/** Paths a step owns: its page, then its related pages without a query (a query names a tab of another page). */
function pathsOf(step: SetupStep): string[] {
  const related = (step.related ?? []).map((link) => link.to).filter((to) => !to.includes('?'));
  return [basePathOf(step), ...related];
}

/** Index of the setup step whose page (longest match; its own page before a related one) holds `path`. */
function stepIndexOf(path: string): number {
  let best = { index: -1, score: 0 };
  SETUP_STEPS.forEach((step, index) => {
    pathsOf(step).forEach((base, order) => {
      const score = covers(base, path) ? base.length * 2 + (order === 0 ? 1 : 0) : 0;
      if (score > best.score) best = { index, score };
    });
  });
  return best.index;
}

function nextStep(index: number, options: NextSetupLinkOptions): SaveLink | null {
  const current = basePathOf(SETUP_STEPS[index]);
  const step = SETUP_STEPS.slice(index + 1).find(
    (candidate) => !candidate.revisit && basePathOf(candidate) !== current && (!options.capabilities || canDoStep(candidate, options.capabilities)),
  );
  return step ? { label: step.page, path: step.to({ unitId: options.unitId ?? '' }) } : null;
}

/** Pages outside the sequence (work orders, …): the next page of the same tab row. */
function nextSection(path: string, capabilities: Capabilities | undefined): SaveLink | null {
  const sections = MASTER_DATA_SECTIONS.filter((section) => !section.end);
  const own = sections.filter((section) => covers(section.to, path)).sort((a, b) => b.to.length - a.to.length)[0];
  if (!own) return null;
  const visible = (section: MasterDataSection) => !capabilities || section.visible(capabilities);
  const next = sections.slice(sections.indexOf(own) + 1).find((section) => section.group === own.group && visible(section));
  return next ? { label: next.label, path: next.to } : null;
}

/**
 * The "Next: <page>" link of the result dialog: the step of the setup sequence (`SETUP_STEPS`, owner 10 Dec 2026) after
 * the one the current page belongs to — the next tab of the menu entry, and after an entry's last tab the first tab of the
 * next entry (Organizations & plants → Plant settings → Plant hierarchy → User management → Production units → …).
 * It skips steps on the same page, revisits of an earlier page and, with `capabilities`, steps the user cannot do (a
 * suggested next step must be reachable by the reader: Go live only for the go-live roles). Pages outside the sequence
 * fall back to the next tab of their row. Null when there is no next page.
 *
 * @example nextSetupLink('/master-data/units/new') // { label: 'Assets', path: '/master-data/assets' }
 * @example nextSetupLink('/master-data/plant-flow') // { label: 'Codes & rules', path: '/master-data/codes-rules' }
 * @example nextSetupLink('/master-data/failure-dictionary', { unitId: 'u1' }) // { label: 'Stop and plan policy', path: '/master-data/stop-policy?unitId=u1' }
 */
export function nextSetupLink(currentPath: string, options: NextSetupLinkOptions = {}): SaveLink | null {
  const path = pathOnly(currentPath);
  const index = stepIndexOf(path);
  return index >= 0 ? nextStep(index, options) : nextSection(path, options.capabilities);
}
