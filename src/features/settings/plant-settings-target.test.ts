import { describe, expect, it } from 'vitest';
import { plantSettingsTarget } from './plant-settings-target';

describe('old Plant settings addresses (owner 10 Dec 2026)', () => {
  it('the loss accounting, PLA cadence and plant-rule anchors open Loss accounting rules, with the anchor', () => {
    expect(plantSettingsTarget('#loss-accounting')).toBe('/setup/loss-accounting#loss-accounting');
    expect(plantSettingsTarget('#pla-cadence')).toBe('/setup/loss-accounting#pla-cadence');
    expect(plantSettingsTarget('#plant-rule-reconciliation_sla')).toBe('/setup/loss-accounting#plant-rule-reconciliation_sla');
  });

  it('the RCA triggers anchor opens the RCA library’s triggers page, without the anchor (owner 14 Dec 2026)', () => {
    expect(plantSettingsTarget('#plant-rule-rca_policy')).toBe('/master-data/rca/triggers');
  });

  it('anything else opens Plant settings, keeping its anchor', () => {
    expect(plantSettingsTarget('')).toBe('/setup/plant-settings');
    expect(plantSettingsTarget('#display')).toBe('/setup/plant-settings#display');
  });
});
