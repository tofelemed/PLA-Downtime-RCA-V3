import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

/** The backend folder (`server/pro-act-backend`), resolved from this file, never from the working directory. */
const BACKEND_ROOT = join(__dirname, '..', '..');
const SKIPPED = /(\.spec\.ts|\.int-spec\.ts|\.d\.ts)$/;

function tsFilesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return tsFilesUnder(path);
    return entry.isFile() && entry.name.endsWith('.ts') ? [path] : [];
  });
}

/**
 * The `.ts` source files under `root` (relative to the backend folder), as backend-relative paths with `/`
 * separators (`src/main.ts`) on every platform, sorted; specs, integration specs and `.d.ts` files skipped.
 */
export function sourceFiles(root = 'src'): string[] {
  return tsFilesUnder(join(BACKEND_ROOT, root))
    .map((file) => relative(BACKEND_ROOT, file).replace(/\\/g, '/'))
    .filter((file) => !SKIPPED.test(file))
    .sort();
}

/** The `sourceFiles()` whose text matches `pattern`, minus the paths that start with an `except` entry. */
export function grepSources(
  pattern: RegExp,
  options: { except?: readonly string[] } = {},
): string[] {
  const except = options.except ?? [];
  const matcher = new RegExp(
    pattern.source,
    pattern.flags.replace(/[gy]/g, ''),
  );
  return sourceFiles()
    .filter((file) => !except.some((prefix) => file.startsWith(prefix)))
    .filter((file) =>
      matcher.test(readFileSync(join(BACKEND_ROOT, file), 'utf8')),
    );
}
