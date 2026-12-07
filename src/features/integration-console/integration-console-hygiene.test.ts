import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * Plan 3.7 static check: the integration console works on the v2 API only — no IndexedDB / StorageService,
 * no PIStore / UniversalConnectorDB / simulated protocol services, no browser storage of anything (the
 * write-only secret never leaves the form), no client-side PI credentials, no fabricated data, no
 * aggregation of figures and no `console.log`.
 */
const ROOT = join(process.cwd(), 'src', 'features', 'integration-console');
const FORBIDDEN: ReadonlyArray<[label: string, pattern: RegExp]> = [
  ['Math.random', /Math\.random/],
  ['reduce (client aggregation)', /\.reduce\(/],
  ['localStorage / sessionStorage', /localStorage|sessionStorage/],
  ['IndexedDB', /indexedDB|IDBDatabase/],
  ['StorageService', /StorageService/],
  ['PIStore / connector DB', /PIStore|UniversalConnector|services\/(pi|storage|streaming|integrations)\//],
  ['v1 PI proxy / browser', /pi-proxy|pi-browser|piWebApiService/i],
  ['console.log', /console\.log/],
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/**
 * UI review 56.6: words the screens never show. The banned code words of the redesign, and British spellings (US
 * spelling throughout). "Server name override (SNI, optional)" is the TLS term; "AF asset servers" is the PI term.
 */
const BANNED_WORDS = /\b(engines?|servers?|slices?|buckets?|payloads?|upserts?)\b|recognis|honour|neighbour|authoris|behaviour|colour|organis|normalis|cancell|centre\b|favour|licence|catalogue|labell(?!edby)/i;
const TERMS_OF_ART = ['Server name override (SNI, optional)', 'Authorization (AF asset servers)'];

/** The text of every string literal, template part and JSX text: what a screen can show (identifiers and URLs left out). */
function displayStrings(file: string): string[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    const parent = node.parent as ts.Node | undefined;
    const moduleName = parent !== undefined && (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent));
    if ((ts.isStringLiteral(node) && !moduleName) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateLiteralToken(node) || ts.isJsxText(node)) {
      found.push(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found
    .filter((text) => !/^[a-z0-9_.:/-]+$/.test(text) && !TERMS_OF_ART.includes(text))
    .map((text) => text.replace(/\S+:\/\/\S+/g, ''));
}

describe('integration console hygiene (plan 3.7)', () => {
  it('shows no banned code word ("engine", "server", "payload" …) and no British spelling (UI review 56.6)', () => {
    const offences = sourceFiles(ROOT).flatMap((file) =>
      displayStrings(file)
        .filter((text) => BANNED_WORDS.test(text))
        .map((text) => `${relative(process.cwd(), file)}: ${text.trim()}`),
    );
    expect(offences).toEqual([]);
  });

  it('no deleted MQTT profile module is imported', () => {
    const deleted = [/mqtt\/feeds\//, /use-feeds-draft/, /profile-draft/, /value-map-/, /feed-templates/, /coverage-text/, /production-loss-events-tab/, /PROFILE_PRESETS/];
    const offenders = sourceFiles(ROOT).filter((file) => deleted.some((pattern) => pattern.test(readFileSync(file, 'utf8'))));
    expect(offenders.map((file) => relative(ROOT, file))).toEqual([]);
  });

  it('uses the v2 API only: no browser storage, legacy connector stores, fabricated data or console.log', () => {
    const offences = sourceFiles(ROOT).flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      return FORBIDDEN.filter(([, pattern]) => pattern.test(text)).map(([label]) => `${relative(process.cwd(), file)}: ${label}`);
    });
    expect(offences).toEqual([]);
  });
});
