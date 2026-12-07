import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Frontend twin of the backend source scan (`server/pro-act-backend/test/support/source-scan.ts`): the
 * `.ts` / `.tsx` files under `src/`, repo-relative with `/` separators (`src/main.tsx`), tests (`*.test.*`) and
 * declaration files skipped. Vitest runs from the repository root, so paths resolve from the working directory.
 */
const REPO_ROOT = process.cwd();
const SKIPPED = /(\.test\.[^/]+|\.d\.ts)$/;

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesUnder(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Sorted source files of `src/` (see above). */
export function sourceFiles(): string[] {
  return filesUnder(join(REPO_ROOT, 'src'))
    .map((path) => relative(REPO_ROOT, path).replace(/\\/g, '/'))
    .filter((path) => !SKIPPED.test(path))
    .sort();
}

/** The source files whose text matches any of `patterns`. */
export function offenders(patterns: readonly RegExp[]): string[] {
  const matchers = patterns.map((pattern) => new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, '')));
  return sourceFiles().filter((path) => {
    const text = readFileSync(join(REPO_ROOT, path), 'utf8');
    return matchers.some((matcher) => matcher.test(text));
  });
}
