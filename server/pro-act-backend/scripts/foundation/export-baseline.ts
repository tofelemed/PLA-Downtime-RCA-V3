/**
 * F0 step 1 (Task 0.3): exports the HDPE-TRAIN 1–14 Nov report figures, as they are, to a baseline file
 * (`compare-baseline.ts` diffs two of them with zero tolerance). Runs against the throwaway restore only
 * (`BASELINE_RUNBOOK.md`). Every report is read once per unit (`unitIds=<id>`) because report rows carry
 * `unitId` but no unit code; keys are `<report>/<unitCode>/…`.
 *
 * Environment: BASELINE_API (API root ending in `/api`), BASELINE_EMAIL, BASELINE_PASSWORD (never written
 * anywhere), BASELINE_OUT; BASELINE_DUMP names the restored dump (a seeded run has none: meta `dumpFile` reads
 * `seeded`); BASELINE_WINDOW_FROM / BASELINE_WINDOW_TO (UTC instants, whole days apart) replace the as-is window
 * (P4 4.11a, A34). Read-only: GET requests only, after the sign-in.
 */
import { execFileSync } from 'child_process';
import { mkdirSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import { PersonaSession } from '../demo-showcase/showcase-client';
import {
  BaselineFile,
  Figure,
  ReportEnvelope,
  canonicalFigure,
  compareKeys,
  flattenFigures,
  isRecord,
  mergeFigures,
  reportEnvelopeOf,
  reportFigures,
} from './baseline-figures';

const TENANT_CODE = 'HDPE-TRAIN';
const UNIT_CODES = ['POLY1', 'DRY1', 'Extruder1', 'BAG1'] as const;
const DAY_MS = 86_400_000;
/** As-is: 1 Nov 00:00 → 15 Nov 00:00 Asia/Tehran (+03:30, no DST since 2022), half-open */
const AS_IS_WINDOW = {
  from: '2026-10-31T20:30:00Z',
  to: '2026-11-14T20:30:00Z',
};

/** The export window: BASELINE_WINDOW_FROM / _TO when set (4.11b: 1 Nov 06:00 → 15 Nov 06:00, 02:30Z), else as-is. */
function exportWindow(): { from: Date; to: Date } {
  const from = new Date(process.env.BASELINE_WINDOW_FROM ?? AS_IS_WINDOW.from);
  const to = new Date(process.env.BASELINE_WINDOW_TO ?? AS_IS_WINDOW.to);
  const span = to.getTime() - from.getTime();
  if (Number.isNaN(span) || span <= 0 || span % DAY_MS !== 0)
    throw new Error(
      'BASELINE_WINDOW_FROM / _TO must be instants whole days apart, from before to',
    );
  return { from, to };
}

const WINDOW = exportWindow();
const PLANT_OFFSET_MS = 3.5 * 3_600_000;
const MAX_PAGES = 50;
const PAGE_LIMIT = '200';
const IDEMPOTENCY_SEED = 'foundation-baseline-v1';

type Figures = Record<string, Figure>;

interface Unit {
  id: string;
  code: string;
}

interface ReportTarget {
  session: PersonaSession;
  tenantId: string;
  unit: Unit;
}

/** A period of the unit in the window, from the loss-statement rows. */
interface PeriodRow {
  periodId: string;
  localDate: string;
  shiftName: string | null;
}

interface DayWindow {
  localDate: string;
  from: Date;
  to: Date;
}

function envOf(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** PersonaSession appends `/api` itself, so it is given the origin of BASELINE_API. */
function originOf(api: string): string {
  const match = /^(.+)\/api\/?$/.exec(api);
  if (!match)
    throw new Error(
      'BASELINE_API must end in /api, e.g. http://127.0.0.1:4014/api',
    );
  return match[1];
}

const arrayOf = (value: unknown): unknown[] =>
  Array.isArray(value) ? (value as unknown[]) : [];

function textOf(value: unknown, what: string): string {
  if (typeof value !== 'string' || !value) throw new Error(`${what} missing`);
  return value;
}

/** 24 h steps from the window start, each named by the plant date of its start (as-is: 00:00 → 00:00 plant time). */
function dayWindows(): DayWindow[] {
  const days = (WINDOW.to.getTime() - WINDOW.from.getTime()) / DAY_MS;
  return Array.from({ length: days }, (_, i) => {
    const from = new Date(WINDOW.from.getTime() + i * DAY_MS);
    const plantMidnight = new Date(from.getTime() + PLANT_OFFSET_MS);
    return {
      localDate: plantMidnight.toISOString().slice(0, 10),
      from,
      to: new Date(from.getTime() + DAY_MS),
    };
  });
}

/** Instants as `toISOString()` (seconds and `Z`, A02); URLSearchParams encodes them. */
function windowParams(target: ReportTarget, from: Date, to: Date) {
  return {
    from: from.toISOString(),
    to: to.toISOString(),
    unitIds: target.unit.id,
  };
}

async function fetchReport(
  target: ReportTarget,
  path: string,
  params: Record<string, string>,
): Promise<ReportEnvelope> {
  const query = new URLSearchParams(params).toString();
  const body = await target.session.get<unknown>(`${path}?${query}`);
  return reportEnvelopeOf(body, target.tenantId, path);
}

function periodRowOf(item: unknown): PeriodRow {
  if (!isRecord(item)) throw new Error('loss-statement row is not an object');
  const shiftName = typeof item.shiftName === 'string' ? item.shiftName : null;
  return {
    periodId: textOf(item.periodId, 'loss-statement periodId'),
    localDate: textOf(item.localDate, 'loss-statement localDate'),
    shiftName,
  };
}

/** Every keyset page of `GET /v2/reports/loss-statement` for one unit and revision. */
async function statementPages(
  target: ReportTarget,
  revision: string,
): Promise<ReportEnvelope[]> {
  const pages: ReportEnvelope[] = [];
  let cursor: string | null = null;
  do {
    const params: Record<string, string> = {
      ...windowParams(target, WINDOW.from, WINDOW.to),
      revision,
      limit: PAGE_LIMIT,
    };
    if (cursor) params.cursor = cursor;
    const page = await fetchReport(
      target,
      '/v2/reports/loss-statement',
      params,
    );
    pages.push(page);
    cursor =
      typeof page.data.nextCursor === 'string' ? page.data.nextCursor : null;
  } while (cursor && pages.length < MAX_PAGES);
  if (cursor) throw new Error(`loss-statement: more than ${MAX_PAGES} pages`);
  return pages;
}

/** `total` and `incomplete` come with page one only; the rows of every page are keyed by date and shift. */
async function exportLossStatement(
  target: ReportTarget,
  revision: 'provisional' | 'approved',
): Promise<{ figures: Figures; rows: PeriodRow[] }> {
  const pages = await statementPages(target, revision);
  const items = pages.flatMap((page) => arrayOf(page.data.items));
  const first = pages[0];
  const data = {
    total: first.data.total,
    incomplete: first.data.incomplete,
    items,
  };
  const prefix = `loss-statement-${revision}/${target.unit.code}`;
  const figures = reportFigures({ ...first, data }, prefix);
  return { figures, rows: items.map(periodRowOf) };
}

/** Loss lines by reason or kind (spec 04 0.3), one plant day at a time. */
async function exportLossTree(
  target: ReportTarget,
  groupBy: 'reason' | 'kind',
): Promise<Figures> {
  const figures: Figures = {};
  for (const day of dayWindows()) {
    const params = { ...windowParams(target, day.from, day.to), groupBy };
    const envelope = await fetchReport(target, '/v2/reports/loss-tree', params);
    const prefix = `loss-tree-${groupBy}/${target.unit.code}/${day.localDate}`;
    mergeFigures(figures, reportFigures(envelope, prefix, ['totals']));
  }
  return figures;
}

async function exportDowntime(target: ReportTarget): Promise<Figures> {
  const params = {
    ...windowParams(target, WINDOW.from, WINDOW.to),
    groupBy: 'day',
  };
  const envelope = await fetchReport(target, '/v2/reports/downtime', params);
  const prefix = `downtime-day/${target.unit.code}`;
  return reportFigures(envelope, prefix, ['summary', 'calendarBasis.total']);
}

async function exportOee(
  target: ReportTarget,
  groupBy: 'day' | 'week',
): Promise<Figures> {
  const params = { ...windowParams(target, WINDOW.from, WINDOW.to), groupBy };
  const envelope = await fetchReport(target, '/v2/reports/oee', params);
  return reportFigures(envelope, `oee-${groupBy}/${target.unit.code}`, [
    'total',
  ]);
}

async function exportReconciliationTrend(
  target: ReportTarget,
): Promise<Figures> {
  const params = {
    ...windowParams(target, WINDOW.from, WINDOW.to),
    groupBy: 'month',
  };
  const path = '/v2/reports/reconciliation-trend';
  const envelope = await fetchReport(target, path, params);
  const prefix = `reconciliation-trend-month/${target.unit.code}`;
  return reportFigures(envelope, prefix, ['totals']);
}

/**
 * An open proposal's figures. `before` / `after` (approved figures and the preview) are lists of slices
 * and ledgers without an identity key, so each is one canonical figure (ids dropped).
 */
function proposalFigures(proposal: Record<string, unknown>) {
  const { trigger, state, before, after } = proposal;
  return {
    trigger,
    state,
    before: before == null ? null : canonicalFigure(before),
    after: after == null ? null : canonicalFigure(after),
  };
}

/**
 * Open change proposals (the restatements of approved days). There is no `GET /v2/period-change-proposals`
 * list: each period of the unit is read through `GET /v2/production-periods/{id}/change-proposals`. Keys
 * are the period's date and shift; two open proposals of one period collide and throw.
 */
async function exportProposals(
  target: ReportTarget,
  rows: readonly PeriodRow[],
): Promise<Figures> {
  const figures: Figures = {};
  for (const row of rows) {
    const path = `/v2/production-periods/${row.periodId}/change-proposals`;
    const proposals = await target.session.listAll<unknown>(path);
    const open = proposals
      .filter(isRecord)
      .filter((proposal) => proposal.state === 'open')
      .map(proposalFigures);
    const segments = [row.localDate, row.shiftName].filter(Boolean);
    const prefix = [`period-change-proposals/${target.unit.code}`, ...segments];
    mergeFigures(figures, flattenFigures(open, prefix.join('/')));
  }
  return figures;
}

async function exportUnit(target: ReportTarget): Promise<Figures> {
  const provisional = await exportLossStatement(target, 'provisional');
  const parts: Figures[] = [
    provisional.figures,
    (await exportLossStatement(target, 'approved')).figures,
    await exportLossTree(target, 'reason'),
    await exportLossTree(target, 'kind'),
    await exportDowntime(target),
    await exportOee(target, 'day'),
    await exportOee(target, 'week'),
    await exportReconciliationTrend(target),
    await exportProposals(target, provisional.rows),
  ];
  const figures: Figures = {};
  parts.forEach((part) => mergeFigures(figures, part));
  return figures;
}

/** The plant by code; the session is not yet bound to a plant, so one page of plants is read directly. */
async function tenantIdOf(session: PersonaSession): Promise<string> {
  const page = await session.get<unknown>('/v2/tenants?limit=500');
  if (!isRecord(page) || !Array.isArray(page.items) || page.nextCursor)
    throw new Error('/v2/tenants: expected one page of plants');
  const plant: unknown = page.items.find(
    (item: unknown) => isRecord(item) && item.code === TENANT_CODE,
  );
  if (!isRecord(plant)) throw new Error(`plant ${TENANT_CODE} not found`);
  return textOf(plant.id, `plant ${TENANT_CODE} id`);
}

async function unitsOf(session: PersonaSession): Promise<Unit[]> {
  const units = await session.listAll<unknown>('/v2/units', {
    status: 'all',
  });
  return UNIT_CODES.map((code) => {
    const found = units.filter(isRecord).filter((unit) => unit.code === code);
    if (found.length !== 1)
      throw new Error(
        `unit ${code}: ${found.length} matches in ${TENANT_CODE}`,
      );
    return { id: textOf(found[0].id, `unit ${code} id`), code };
  });
}

async function openSession(tenantId: string): Promise<PersonaSession> {
  const origin = originOf(envOf('BASELINE_API'));
  const email = envOf('BASELINE_EMAIL');
  const session = new PersonaSession(
    email,
    envOf('BASELINE_PASSWORD'),
    origin,
    tenantId,
    IDEMPOTENCY_SEED,
  );
  await session.login();
  return session;
}

function writeBaseline(
  out: string,
  dumpFile: string,
  figures: Figures,
): BaselineFile {
  const sorted = Object.entries(figures).sort(([a], [b]) => compareKeys(a, b));
  const file: BaselineFile = {
    meta: {
      tenantCode: TENANT_CODE,
      window: { from: WINDOW.from.toISOString(), to: WINDOW.to.toISOString() },
      gitCommit: execFileSync('git', ['rev-parse', 'HEAD'], {
        encoding: 'utf8',
      }).trim(),
      dumpFile,
      exportedAt: new Date().toISOString(),
    },
    figures: Object.fromEntries(sorted),
  };
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(file, null, 2)}\n`);
  return file;
}

async function main(): Promise<void> {
  const out = envOf('BASELINE_OUT');
  const dumpFile = process.env.BASELINE_DUMP || 'seeded';
  const tenantId = await tenantIdOf(await openSession(''));
  const session = await openSession(tenantId);
  const figures: Figures = {};
  for (const unit of await unitsOf(session)) {
    process.stderr.write(`exporting ${unit.code}\n`);
    mergeFigures(figures, await exportUnit({ session, tenantId, unit }));
  }
  const file = writeBaseline(out, dumpFile, figures);
  const count = Object.keys(file.figures).length;
  process.stdout.write(
    `${count} figures of ${TENANT_CODE} written to ${out} (${session.requests} requests)\n`,
  );
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`export-baseline failed: ${message}\n`);
    process.exit(1);
  });
}
