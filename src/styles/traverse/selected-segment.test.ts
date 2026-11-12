import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * UI review X12 (owner D15/D16, skill §13 rule 7): a selected segment of a toggle group (Plan | Capacity, All | Unread)
 * is surface.selected with action.primary text in both themes. The rule lives in the Forge bridge; the generated
 * shadcn primitive is untouched. The tokens switch with the theme, so one rule serves day and night.
 */
const BRIDGE = readFileSync(join(process.cwd(), 'src', 'styles', 'traverse', 'shadcn-bridge-tw3.css'), 'utf8').replace(/\r\n/g, '\n');

/** The declarations of the first rule whose selector holds `needle`. */
function ruleOf(needle: string): string | null {
  const match = new RegExp(`([^{}]*${needle.replace(/[[\]()=:'"]/g, '\\$&')}[^{}]*)\\{([^}]*)\\}`).exec(BRIDGE);
  return match ? match[2] : null;
}

describe('selected segment (UI review X12)', () => {
  it('a toggle item that is on (single: role radio; multiple or standalone: aria-pressed) takes the selected surface and primary text', () => {
    const rule = ruleOf("[data-state='on']");
    expect(rule).not.toBeNull();
    expect(rule).toContain('background-color: var(--traverse-surface-selected)');
    expect(rule).toContain('color: var(--traverse-action-primary)');
    const selector = /([^{}]*)\{[^}]*--traverse-surface-selected/.exec(BRIDGE)?.[1] ?? '';
    expect(selector).toContain("[role='radio']");
    expect(selector).toContain('[aria-pressed]');
  });
});
