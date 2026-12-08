import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Task 2.8 (owner decision 9, USD only): no IRR literal, no display-currency import and no currency switch
 * remain in the frontend source. Local scan; Task 2.10 moves it onto the shared `src/test/source-scan.ts`.
 */
const ROOT = process.cwd();
const SRC = join(ROOT, 'src');

interface ScanOptions {
  except: readonly string[];
  skipTests: boolean;
}

function sourceFiles(dir: string, skipTests: boolean): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path, skipTests);
    if (!/\.(ts|tsx)$/.test(name)) return [];
    return skipTests && /\.test\.tsx?$/.test(name) ? [] : [path];
  });
}

function offenders(pattern: RegExp, { except, skipTests }: ScanOptions): string[] {
  return sourceFiles(SRC, skipTests)
    .map((file) => relative(ROOT, file).split(sep).join('/'))
    .filter((file) => !except.includes(file))
    .filter((file) => pattern.test(readFileSync(join(ROOT, file), 'utf8')));
}

describe('USD-only hygiene (2.8)', () => {
  it('no IRR literal, no display-currency import, no currency switch remain in src', () => {
    expect(offenders(/./, { except: [], skipTests: true })).toContain('src/main.tsx'); // the scan is not empty
    expect(
      offenders(/['"]IRR['"]|display-currency|useDisplayCurrency|DisplayCurrencyToggle/, { except: ['src/api/v2/schema.d.ts'], skipTests: true }),
    ).toEqual([]);
  });

  it('no FX field is left in types, cells, tests or fixtures (8.2a: the server sends none)', () => {
    const self = 'src/features/ux-kit/format/usd-only-hygiene.test.ts';
    expect(offenders(/fxRateIds|fxMissingLines|fxProvisional|nativeAmount/, { except: ['src/api/v2/schema.d.ts', self], skipTests: false })).toEqual([]);
  });
});
