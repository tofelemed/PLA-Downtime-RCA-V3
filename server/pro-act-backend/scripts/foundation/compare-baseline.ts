/**
 * F0 step 1 (Task 0.3): zero-tolerance compare of two baseline files written by `export-baseline.ts`.
 * Usage: `npx ts-node scripts/foundation/compare-baseline.ts <before.json> <after.json>`. Writes one line per
 * differing figure (`key  before → after`) and exits 1 when there is any; otherwise `0 differences`, exit 0.
 */
import { readFileSync } from 'fs';
import {
  Figure,
  FigureDiff,
  diffFigures,
  parseBaselineFile,
} from './baseline-figures';

const USAGE =
  'usage: ts-node scripts/foundation/compare-baseline.ts <before.json> <after.json>\n';

/** JSON keeps `"1"` and `1` (and `null`) apart; a figure missing from one file shows as `(absent)`. */
const show = (figure: Figure | undefined) =>
  figure === undefined ? '(absent)' : JSON.stringify(figure);

const lineOf = (diff: FigureDiff) =>
  `${diff.key}  ${show(diff.before)} → ${show(diff.after)}\n`;

function readBaseline(path: string) {
  return parseBaselineFile(readFileSync(path, 'utf8'), path);
}

function main(args: readonly string[]): number {
  if (args.length !== 2) {
    process.stderr.write(USAGE);
    return 2;
  }
  const diffs = diffFigures(readBaseline(args[0]), readBaseline(args[1]));
  if (diffs.length === 0) {
    process.stdout.write('0 differences\n');
    return 0;
  }
  diffs.forEach((diff) => process.stdout.write(lineOf(diff)));
  process.stderr.write(`${diffs.length} differences\n`);
  return 1;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`compare-baseline failed: ${message}\n`);
    process.exitCode = 2;
  }
}
