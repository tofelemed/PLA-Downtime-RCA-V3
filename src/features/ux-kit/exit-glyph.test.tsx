import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExitGlyph } from './exit-glyph';

const ROOT = join(process.cwd(), 'src');

function componentFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return componentFiles(path);
    return name.endsWith('.tsx') && !/\.(test|spec)\.tsx$/.test(name) ? [path] : [];
  });
}

/** A "↗" left in JSX text once comments and string literals (help prose) are taken out. */
function bareArrows(text: string): number[] {
  return text.split('\n').flatMap((line, index) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*') || trimmed.startsWith('{/*')) return [];
    const code = line.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g, '').replace(/\{\/\*.*?\*\/\}/g, '');
    return code.includes('↗') ? [index + 1] : [];
  });
}

/** UI review X3 (owner D15/D16, skill §13 rule 16): the "↗" text rendered as a blue emoji tile on Windows. */
describe('one exit glyph (UI review X3)', () => {
  it('is the outlined icon, hidden from screen readers: the link is named by its words', () => {
    render(
      <a href="/reports">
        Reports &amp; exports
        <ExitGlyph />
      </a>,
    );
    const link = screen.getByRole('link', { name: 'Reports & exports' });
    const glyph = link.querySelector('svg') as SVGElement;
    expect(glyph).toHaveAttribute('aria-hidden', 'true');
    expect(glyph).toHaveAttribute('data-exit-glyph');
    expect(link.textContent).not.toContain('↗');
  });

  it('no component writes a bare "↗" in its JSX text any more', () => {
    const found = componentFiles(ROOT).flatMap((path) =>
      bareArrows(readFileSync(path, 'utf8')).map((line) => `${relative(ROOT, path).replace(/\\/g, '/')}:${line}`),
    );
    expect(found).toEqual([]);
  });
});
