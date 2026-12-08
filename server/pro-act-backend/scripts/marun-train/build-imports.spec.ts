import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

/** The backend image copies `src` and `scripts` only (Dockerfile) and the build excludes `test`, so no non-spec seeder file may import from `test/`. */
function seederFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return seederFiles(path);
    return name.endsWith('.ts') && !name.endsWith('.spec.ts') ? [path] : [];
  });
}

describe('Marun seeder build imports (4.11b)', () => {
  it('no non-spec file imports from the test folder', () => {
    const offenders = seederFiles(__dirname).filter((path) =>
      /from '(\.\.\/)+test\//.test(readFileSync(path, 'utf8')),
    );
    expect(offenders.map((path) => relative(__dirname, path))).toEqual([]);
  });
});
