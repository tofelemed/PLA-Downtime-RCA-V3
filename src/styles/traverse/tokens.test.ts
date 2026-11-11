import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Page 0 (FORGE redesign, owner D2-1 / D3): every colour comes from the Traverse design system skill. The
 * token file is a byte-identical copy of the skill's (skill §13 rule 21), and a `var(--traverse-…)` name that
 * the token file does not define would silently void its whole declaration, so every name used is checked.
 */
const ROOT = process.cwd();
const SKILL_TOKENS = join(ROOT, '.claude', 'skills', 'traverse-design-system', 'references', 'tokens.css');
const APP_TOKENS = join(ROOT, 'src', 'styles', 'traverse', 'tokens.css');
/** line endings only: `core.autocrlf` may rewrite them on checkout */
const lf = (text: string) => text.replace(/\r\n/g, '\n');
const read = (path: string) => lf(readFileSync(path, 'utf8'));

function files(dir: string, pattern: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path, pattern);
    return pattern.test(name) ? [path] : [];
  });
}

const defined = new Set([...read(APP_TOKENS).matchAll(/(--traverse-[a-z0-9-]+)\s*:/g)].map((match) => match[1]));

describe('Traverse tokens (page 0)', () => {
  it('src/styles/traverse/tokens.css is a byte-identical copy of the skill token file', () => {
    expect(read(APP_TOKENS)).toBe(read(SKILL_TOKENS));
  });

  it('every --traverse-* name used in the app is defined by the token file', () => {
    const sources = [...files(join(ROOT, 'src'), /\.(css|ts|tsx)$/), join(ROOT, 'tailwind.config.ts')].filter((path) => path !== APP_TOKENS);
    const undefinedNames = sources.flatMap((path) =>
      [...read(path).matchAll(/var\((--traverse-[a-z0-9-]+)/g)]
        .map((match) => match[1])
        .filter((name) => !defined.has(name))
        .map((name) => `${relative(ROOT, path).replace(/\\/g, '/')}: ${name}`),
    );
    expect(undefinedNames).toEqual([]);
  });

  it('the stylesheet loads the tokens, then the shadcn bridge, then the Forge aliases, before Tailwind', () => {
    const css = read(join(ROOT, 'src', 'index.css'));
    const order = ['./styles/traverse/tokens.css', './styles/traverse/shadcn-bridge-tw3.css', './styles/traverse/forge-aliases.css', '@tailwind base'].map((needle) => css.indexOf(needle));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('the bridge and the aliases hold no colour literal: every colour is a Traverse token', () => {
    for (const name of ['shadcn-bridge-tw3.css', 'forge-aliases.css']) {
      const css = read(join(ROOT, 'src', 'styles', 'traverse', name)).replace(/\/\*[\s\S]*?\*\//g, '');
      const values = [...css.matchAll(/--[a-z0-9-]+\s*:\s*([^;]+);/g)].map((match) => match[1].trim());
      expect(values.length).toBeGreaterThan(10);
      expect(values.filter((value) => !/^var\(--traverse-[a-z0-9-]+\)$/.test(value))).toEqual([]);
    }
  });
});
