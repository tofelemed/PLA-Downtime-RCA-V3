#!/usr/bin/env node
/**
 * Token gate (FORGE redesign page 0; Traverse skill §13 rule 25). Runs in `prebuild`, so a violation fails the
 * build and the Docker image. Scans app source under src/ (generated src/components/ui and tests excluded):
 *
 *   palette   Tailwind palette or white / black colour classes      (use a token class)
 *   hex       hex colour literals                                   (only the token file holds them)
 *   literal   rgb() / hsl() / oklch() with numbers                  (hsl(var(--chart-…)) is fine)
 *   dark      `dark:` utilities and the old `.dark` theme selector  (themes are data-theme day / night)
 *   undefined var(--traverse-…) names the token file does not define (a typo voids the whole declaration)
 *
 * Every allow-list entry names a file, the gate it skips and the reason.
 * Usage: node scripts/theme/check-tokens.mjs [--root <repo root>]
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const rootArg = process.argv.indexOf('--root');
const ROOT = rootArg > -1 ? process.argv[rootArg + 1] : process.cwd();
const SRC = join(ROOT, 'src');
const TOKENS = join(SRC, 'styles', 'traverse', 'tokens.css');

const ALLOW = [
  { file: 'src/features/admin/branding/branding-section.tsx', gate: 'hex', reason: 'defaults of the stored brand colour inputs (data, disabled on the form)' },
  { file: 'src/features/master-data/rca/checklist-detail-page.tsx', gate: 'hex', reason: "a checklist's user-picked colour (data)" },
  { file: 'src/features/shell/brand-colors.ts', gate: 'hex', reason: 'contrast maths on stored colour values (data)' },
  { file: 'src/App.css', gate: 'hex', reason: 'Vite template leftover that nothing imports (C1-23); deletion waits for the owner' },
];

const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const PREFIX = 'bg|text|border|border-[trblxy]|ring|ring-offset|fill|stroke|from|via|to|outline|divide|placeholder|shadow|accent|caret|decoration';
const GATES = {
  palette: new RegExp(`(?<![\\w-])(?:[a-z0-9:-]*:)?(?:${PREFIX})-(?:(?:${PALETTE})-\\d{2,3}|white|black)(?:\\/\\d{1,3})?(?![\\w-])`, 'g'),
  hex: /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g,
  literal: /\b(?:rgba?|hsla?|oklch)\(\s*\d/g,
  dark: /(?<![\w-])dark:[\w[\]/.-]+|(?:^|[\s,}])\.dark\b/g,
};

/** Colours in comments are not rendered: strip block and line comments before scanning. */
function withoutComments(text, file) {
  const noBlock = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  return file.endsWith('.css') ? noBlock : noBlock.replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
}

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(tsx?|css)$/.test(name) && !/\.(test|spec)\.tsx?$/.test(name) && !name.endsWith('.d.ts')) out.push(path);
  }
  return out;
}

if (!existsSync(TOKENS)) {
  console.error('Token gate: src/styles/traverse/tokens.css is missing (copy it byte-identical from the Traverse skill).');
  process.exit(1);
}
const defined = new Set([...readFileSync(TOKENS, 'utf8').matchAll(/(--traverse-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
const allowed = (file, gate) => ALLOW.some((entry) => entry.file === file && entry.gate === gate);
const violations = [];
for (const path of walk(SRC, [])) {
  const file = relative(ROOT, path).split(sep).join('/');
  if (file.startsWith('src/components/ui/') || path === TOKENS) continue;
  const text = withoutComments(readFileSync(path, 'utf8'), file);
  for (const [gate, rule] of Object.entries(GATES)) {
    if (allowed(file, gate)) continue;
    for (const match of text.match(rule) ?? []) violations.push(`${file}  [${gate}]  ${match.trim()}`);
  }
  for (const match of text.matchAll(/var\((--traverse-[a-z0-9-]+)/g)) {
    if (!defined.has(match[1])) violations.push(`${file}  [undefined]  ${match[1]}`);
  }
}

if (violations.length > 0) {
  console.error(`Token gate: ${violations.length} violation(s). Colours come from the Traverse tokens (src/styles/traverse).`);
  for (const line of violations) console.error(`  ${line}`);
  process.exit(1);
}
console.log('Token gate: clean.');
