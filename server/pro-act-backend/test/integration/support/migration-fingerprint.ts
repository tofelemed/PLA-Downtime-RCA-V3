import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import * as path from 'node:path';
import { DataSourceOptions } from 'typeorm';

/** The `migrations` setting of a DataSource: file globs such as `<folder>/*{.ts,.js}`. */
export type MigrationsSetting = Extract<
  DataSourceOptions,
  { type: 'postgres' }
>['migrations'];

const FINGERPRINT_LENGTH = 12;
/** Hashed first: bump it when the template build changes, so templates built by older code are not reused. */
const FINGERPRINT_FORMAT = 'proact-template-build-1';
const GLOB_CHARACTERS = /[*?{}[\]]/;
const RELATIVE_IMPORT =
  /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g;
const IMPORT_SUFFIXES = ['', '.ts', '.js', '/index.ts', '/index.js'];

/** `{a,b}` → `(?:a|b)`, `*` and `?` within one path segment; everything else literal. */
function globToRegExp(glob: string): RegExp {
  let source = '';
  let depth = 0;
  for (const char of glob) {
    if (char === '{') depth += 1;
    if (char === '}') depth -= 1;
    if (char === '*') source += '[^/]*';
    else if (char === '?') source += '[^/]';
    else if (char === '{') source += '(?:';
    else if (char === '}') source += ')';
    else if (char === ',' && depth > 0) source += '|';
    else source += char.replace(/[.+^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${source}$`);
}

/** The globs of the `migrations` setting; class entries cannot be fingerprinted. */
function migrationGlobs(migrations: MigrationsSetting): string[] {
  const entries = Array.isArray(migrations)
    ? migrations
    : Object.values(migrations ?? {});
  return entries.map((entry) => {
    if (typeof entry === 'string') return entry;
    throw new Error(
      'The template fingerprint needs the migrations setting as file globs.',
    );
  });
}

/** Folder of the first migrations glob: the root of the paths in the fingerprint. */
function migrationsRoot(migrations: MigrationsSetting): string {
  const [first] = migrationGlobs(migrations);
  if (!first) throw new Error('The migrations setting names no folder.');
  return path.resolve(path.posix.dirname(first));
}

/** Absolute paths of the migration files the DataSource loads (`<folder>/<file pattern>` globs). */
export function migrationFiles(migrations: MigrationsSetting): string[] {
  const files = new Set<string>();
  for (const glob of migrationGlobs(migrations)) {
    const folder = path.posix.dirname(glob);
    if (GLOB_CHARACTERS.test(folder)) {
      throw new Error(`Unsupported migrations glob "${glob}".`);
    }
    const pattern = globToRegExp(path.posix.basename(glob));
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.isFile() && pattern.test(entry.name)) {
        files.add(path.resolve(folder, entry.name));
      }
    }
  }
  return [...files].sort();
}

function resolveImport(from: string, specifier: string): string {
  const base = path.resolve(path.dirname(from), specifier);
  const found = IMPORT_SUFFIXES.map((suffix) => base + suffix).find(
    (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
  );
  if (found) return found;
  throw new Error(
    `Cannot fingerprint the migrations: "${specifier}" imported by ${from} is not a file.`,
  );
}

/** The files plus every file they import by relative path, recursively. */
function withRelativeImports(files: string[]): string[] {
  const seen = new Set(files);
  const queue = [...files];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    const source = readFileSync(file, 'utf8');
    for (const [, specifier] of source.matchAll(RELATIVE_IMPORT)) {
      const imported = resolveImport(file, specifier);
      if (seen.has(imported)) continue;
      seen.add(imported);
      queue.push(imported);
    }
  }
  return [...seen];
}

/**
 * First 12 hex of a sha256 over the relative path (from the migrations folder) and the content of every
 * migration file and every file they import by relative path, in path order. Any edit, addition or
 * removal gives a new value; the same files in another checkout give the same value.
 */
export function migrationFingerprint(migrations: MigrationsSetting): string {
  const root = migrationsRoot(migrations);
  const entries = withRelativeImports(migrationFiles(migrations))
    .map((file) => ({
      file,
      relative: path.relative(root, file).split(path.sep).join('/'),
    }))
    .sort((a, b) => (a.relative < b.relative ? -1 : 1));
  const hash = createHash('sha256').update(FINGERPRINT_FORMAT);
  for (const { file, relative } of entries) {
    const content = readFileSync(file);
    hash.update(`\0${relative}\0${content.length}\0`).update(content);
  }
  return hash.digest('hex').slice(0, FINGERPRINT_LENGTH);
}
