import { LOSS_ACCOUNTING_RULES_PATH, PLANT_SETTINGS_PATH } from '@/features/master-data/components/master-data-sections';

/** The cards that moved from Plant settings to Loss accounting rules (owner 10 Dec 2026), by their anchor. */
const LOSS_ACCOUNTING_ANCHORS = ['#loss-accounting', '#pla-cadence'];

/** The page of an old Plant settings anchor: Loss accounting rules for the cards that moved there, else Plant settings. */
export function plantSettingsPath(hash: string): string {
  const moved = LOSS_ACCOUNTING_ANCHORS.includes(hash) || hash.startsWith('#plant-rule-');
  return moved ? LOSS_ACCOUNTING_RULES_PATH : PLANT_SETTINGS_PATH;
}

/**
 * Where an old Plant settings address (`/admin?tab=settings#…`, `/settings`) now lives: the loss accounting, PLA
 * cadence and plant-rule anchors open Loss accounting rules, everything else Plant settings; the anchor travels along.
 *
 * @example plantSettingsTarget('#plant-rule-coverage_gate') // '/setup/loss-accounting#plant-rule-coverage_gate'
 * @example plantSettingsTarget('') // '/setup/plant-settings'
 */
export function plantSettingsTarget(hash: string): string {
  return `${plantSettingsPath(hash)}${hash}`;
}
