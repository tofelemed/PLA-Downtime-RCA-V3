/**
 * F0 step 1 (Task 0.3): the figures of the as-is regression snapshot. Report responses are flattened into
 * one map of stable keys (`<report>/<unitCode>/<identity…>/<field…>`) and two snapshots are compared with
 * zero tolerance. Pure functions: the exporter and the compare CLI do the I/O.
 */

export type Figure = string | number | boolean | null;

export interface BaselineFile {
  meta: {
    tenantCode: string;
    window: { from: string; to: string };
    gitCommit: string;
    dumpFile: string;
    exportedAt: string;
  };
  figures: Record<string, Figure>;
}

export interface FigureDiff {
  key: string;
  before: Figure | undefined;
  after: Figure | undefined;
}

/** Identity keys of an array item, in path order (B-0.3 a); they become path segments, never figures. */
export const IDENTITY_KEYS = [
  'unitCode',
  'localDate',
  'shiftName',
  'reasonCode',
  'kind',
  'key',
  'metric',
] as const;

/** Ids, id lists and timestamps differ between two exports of the same data (B-0.3 b: case-sensitive). */
const VOLATILE_KEY = /(Id|Ids|At)$|^(id|fingerprint|etag|rowVersion)$/;

const NOTHING_SKIPPED: ReadonlySet<string> = new Set();

type Figures = Record<string, Figure>;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFigure(value: unknown): value is Figure {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  );
}

const hasKey = (figures: Figures, key: string) => Object.hasOwn(figures, key);

function put(figures: Figures, key: string, value: Figure): void {
  if (hasKey(figures, key)) throw new Error(`duplicate figure key ${key}`);
  figures[key] = value;
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const name of Object.keys(value).sort()) {
    if (!VOLATILE_KEY.test(name)) out[name] = canonical(value[name]);
  }
  return out;
}

/** One figure for a value that has no identity of its own: its JSON, keys sorted, volatile keys dropped. */
export function canonicalFigure(value: unknown): string {
  return JSON.stringify(canonical(value)) ?? 'null';
}

function walk(value: unknown, path: string, figures: Figures): void {
  if (value === undefined) return;
  if (isFigure(value)) return put(figures, path, value);
  if (Array.isArray(value)) return walkArray(value, path, figures);
  if (isRecord(value)) return walkObject(value, path, figures, NOTHING_SKIPPED);
  throw new Error(`unsupported value at ${path}`);
}

/**
 * Object properties are path segments. An array of records adds no segment (its items are keyed by their
 * identity); an array of plain values is one figure under its property name.
 */
function walkObject(
  value: Record<string, unknown>,
  path: string,
  figures: Figures,
  skip: ReadonlySet<string>,
): void {
  for (const [name, child] of Object.entries(value)) {
    if (skip.has(name) || VOLATILE_KEY.test(name)) continue;
    const rows = Array.isArray(child) && child.some(isRecord);
    walk(child, rows ? path : `${path}/${name}`, figures);
  }
}

function walkArray(items: unknown[], path: string, figures: Figures): void {
  if (items.length === 0) return;
  if (!items.some(isRecord)) return put(figures, path, canonicalFigure(items));
  for (const item of items) {
    if (!isRecord(item)) throw new Error(`mixed array at ${path}`);
    walkItem(item, path, figures);
  }
}

/** An array item: its non-null identity keys, in IDENTITY_KEYS order, extend the path; never an index. */
function walkItem(
  item: Record<string, unknown>,
  path: string,
  figures: Figures,
): void {
  const segments = [path];
  const identity = new Set<string>();
  for (const name of IDENTITY_KEYS) {
    const value = item[name];
    if (!isFigure(value)) continue;
    identity.add(name);
    if (value !== null) segments.push(String(value));
  }
  walkObject(item, segments.join('/'), figures, identity);
}

/** Flattens a report response into figures keyed under `prefix`; throws on a key produced twice. */
export function flattenFigures(source: unknown, prefix: string): Figures {
  const figures: Figures = {};
  walk(source, prefix, figures);
  return figures;
}

/** Adds the figures of another section; a key both have throws instead of overwriting a figure. */
export function mergeFigures(target: Figures, source: Figures): void {
  for (const [key, value] of Object.entries(source)) put(target, key, value);
}

/** API03 envelope of an analytical report (`src/v2/common/response.ts` AnalyticsResponse), as exported. */
export interface ReportEnvelope {
  data: Record<string, unknown>;
  dataQuality: unknown;
  coverage: unknown;
  isProvisional: unknown;
  policyVersion: unknown;
}

/** Narrows a report body; refuses one answered for another plant than `tenantId`. */
export function reportEnvelopeOf(
  body: unknown,
  tenantId: string,
  path: string,
): ReportEnvelope {
  if (!isRecord(body) || !isRecord(body.data) || !isRecord(body.scope))
    throw new Error(`${path}: not an analytics response`);
  if (body.scope.tenantId !== tenantId)
    throw new Error(`${path} answered for another plant`);
  const { data, dataQuality, coverage, isProvisional, policyVersion } = body;
  return { data, dataQuality, coverage, isProvisional, policyVersion };
}

/** Removes the section at a dotted path of `data` (e.g. `calendarBasis.total`) and returns it. */
function takeSection(data: Record<string, unknown>, path: string): unknown {
  const names = path.split('.');
  const leaf = names.pop() ?? '';
  let parent: unknown = data;
  for (const name of names) parent = isRecord(parent) ? parent[name] : null;
  if (!isRecord(parent)) return undefined;
  const section = parent[leaf];
  delete parent[leaf];
  return section;
}

/**
 * The figures of one response: the envelope's quality, coverage, provisional flag and policy versions
 * (never `asOf`, the server clock, nor `scope`), and `data`. Each secondary array named in `sections` is
 * taken out of `data` and flattened under its own prefix (`<prefix>/<section>`), so it cannot collide with
 * the rows; the duplicate check stays on.
 */
export function reportFigures(
  envelope: ReportEnvelope,
  prefix: string,
  sections: readonly string[] = [],
): Figures {
  const { data, dataQuality, coverage, isProvisional, policyVersion } =
    envelope;
  const head = { dataQuality, coverage, isProvisional, policyVersion };
  const figures = flattenFigures(head, prefix);
  const rest = structuredClone(data);
  for (const section of sections) {
    const source = takeSection(rest, section);
    const sectionPrefix = `${prefix}/${section.split('.').join('/')}`;
    mergeFigures(figures, flattenFigures(source, sectionPrefix));
  }
  mergeFigures(figures, flattenFigures(rest, prefix));
  return figures;
}

/** Code-unit order: the same on every machine and locale. */
export function compareKeys(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

const figureOf = (figures: Figures, key: string): Figure | undefined =>
  hasKey(figures, key) ? figures[key] : undefined;

/** Every key whose figure differs (tolerance 0, decimal strings compared as strings), sorted by key. */
export function diffFigures(
  before: BaselineFile,
  after: BaselineFile,
): FigureDiff[] {
  const keys = new Set([
    ...Object.keys(before.figures),
    ...Object.keys(after.figures),
  ]);
  return [...keys].sort(compareKeys).flatMap((key) => {
    const was = figureOf(before.figures, key);
    const now = figureOf(after.figures, key);
    return was === now ? [] : [{ key, before: was, after: now }];
  });
}

function stringField(value: unknown, path: string, source: string): string {
  if (typeof value !== 'string') throw new Error(`${source}: ${path} missing`);
  return value;
}

function figuresOf(value: unknown, source: string): Figures {
  if (!isRecord(value)) throw new Error(`${source}: figures missing`);
  const figures: Figures = {};
  for (const [key, figure] of Object.entries(value)) {
    if (!isFigure(figure))
      throw new Error(
        `${source}: figure ${key} is not a string, number, boolean or null`,
      );
    figures[key] = figure;
  }
  return figures;
}

/** Reads a baseline file written by the exporter; `source` names it in errors. */
export function parseBaselineFile(text: string, source: string): BaselineFile {
  const parsed: unknown = JSON.parse(text);
  if (!isRecord(parsed) || !isRecord(parsed.meta))
    throw new Error(`${source}: not a baseline file`);
  const { meta } = parsed;
  const window = isRecord(meta.window) ? meta.window : {};
  return {
    meta: {
      tenantCode: stringField(meta.tenantCode, 'meta.tenantCode', source),
      window: {
        from: stringField(window.from, 'meta.window.from', source),
        to: stringField(window.to, 'meta.window.to', source),
      },
      gitCommit: stringField(meta.gitCommit, 'meta.gitCommit', source),
      dumpFile: stringField(meta.dumpFile, 'meta.dumpFile', source),
      exportedAt: stringField(meta.exportedAt, 'meta.exportedAt', source),
    },
    figures: figuresOf(parsed.figures, source),
  };
}
