import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * UI review X24 (skill §8: invalid = status.danger.fg border + message). Every control marked aria-invalid="true" takes
 * the danger border, app-wide. The rule lives in the Forge bridge; the generated shadcn primitives are untouched.
 * jsdom does not cascade this stylesheet into computed styles, so the test reads the rule and its selector: the
 * attribute it keys on is asserted on the controls themselves (date-time, form-field and date-input tests).
 */
const BRIDGE = readFileSync(join(process.cwd(), 'src', 'styles', 'traverse', 'shadcn-bridge-tw3.css'), 'utf8')
  .replace(/\r\n/g, '\n')
  .replace(/\/\*[\s\S]*?\*\//g, '');

/** Selector and declarations of the first rule whose selector holds `needle`. */
function ruleOf(needle: string): { selector: string; body: string } | null {
  const escaped = needle.replace(/[[\]()=:'"]/g, '\\$&');
  const match = new RegExp(`([^{}]*${escaped}[^{}]*)\\{([^}]*)\\}`).exec(BRIDGE);
  return match ? { selector: match[1].trim(), body: match[2] } : null;
}

describe('invalid field border (UI review X24)', () => {
  it('a control marked aria-invalid="true" takes the danger border token', () => {
    const rule = ruleOf("[aria-invalid='true']");
    expect(rule).not.toBeNull();
    expect(rule?.body).toContain('border-color: var(--traverse-status-danger-fg)');
  });

  it('covers inputs, textareas, native selects and button controls (select triggers, checkboxes)', () => {
    const selector = ruleOf("[aria-invalid='true']")?.selector ?? '';
    for (const element of ['input', 'textarea', 'select', 'button']) expect(selector).toMatch(new RegExp(`\\b${element}\\b`));
  });

  it('an element name plus the attribute outranks the border-input utility (one class), so the border shows in both themes', () => {
    const selector = ruleOf("[aria-invalid='true']")?.selector ?? '';
    expect(selector).toBe(":is(input, textarea, select, button)[aria-invalid='true']");
  });

  it('leaves the focus ring alone (no outline, box-shadow or ring change)', () => {
    const body = ruleOf("[aria-invalid='true']")?.body ?? '';
    expect(body).not.toMatch(/outline|box-shadow|--tw-ring/);
    expect(body.trim().split(';').filter((line) => line.trim() !== '')).toHaveLength(1);
  });
});
