import { ApiProperty } from '@nestjs/swagger';
import { AuditLog } from '../../../audit-log/audit-log.entity';

/** `GET /v2/audit-logs` item: who did what to which record, when; the actor named on the server. */
export interface AuditEntryV2View {
  id: string;
  timestamp: string;
  actorId: string;
  /** directory name, else the name the client recorded, else null ("Unknown user") */
  actorName: string | null;
  /** CREATE, UPDATE, DELETE, READ, LOGIN, … (screens show a label) */
  action: string;
  entityType: string;
  entityId: string;
  /** one-line summary of the details */
  message: string | null;
  /**
   * the record's own name when the entry carries it (an automatic entry on the record itself), else null; a screen
   * shows it beside the record type, so the list says each fact once (UI review 63.4)
   */
  recordName: string | null;
  /**
   * what the summary says beyond the action, the record type and the record's name: a write under the record
   * ("Added action to investigation · …"), a settings change, a free-text summary; null when nothing is left
   */
  summaryRest: string | null;
  /** the details as stored (JSON pretty-printed), for the entry's detail page */
  details: string | null;
}

export class AuditCount {
  @ApiProperty() key: string;
  @ApiProperty() count: number;
}

export class AuditDayCount {
  @ApiProperty({
    description:
      "Plant-local day, YYYY-MM-DD (default site's timezone, else the tenant's, else UTC)",
  })
  day: string;
  @ApiProperty() count: number;
}

/** `GET /v2/audit-logs/summary`: counts of the filtered entries, computed on the server. */
export class AuditSummaryView {
  @ApiProperty() total: number;
  @ApiProperty({ type: [AuditCount] }) byAction: AuditCount[];
  @ApiProperty({ type: [AuditCount] }) byEntityType: AuditCount[];
  @ApiProperty({ type: [AuditDayCount] }) byDay: AuditDayCount[];
  @ApiProperty() asOf: string;
}

interface ParsedDetails {
  message: string | null;
  userName: string | null;
  pretty: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Details are free text or JSON (`{userName, message, …}` from client audit calls). */
export function parseAuditDetails(
  raw: string | null | undefined,
): ParsedDetails {
  if (!raw) return { message: null, userName: null, pretty: null };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return { message: raw, userName: null, pretty: raw };
    const message = typeof parsed.message === 'string' ? parsed.message : null;
    const userName =
      typeof parsed.userName === 'string' ? parsed.userName : null;
    return { message, userName, pretty: JSON.stringify(parsed, null, 2) };
  } catch {
    return { message: raw, userName: null, pretty: raw };
  }
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** Verbs of the automatic entries (`CREATE Task "…" via API POST …`) in the words a screen uses. */
const AUTO_VERBS: Readonly<Record<string, string>> = {
  CREATE: 'Created',
  UPDATE: 'Changed',
  DELETE: 'Deleted',
  READ: 'Viewed',
};

/** Record types whose plain name differs from their split-up type name. */
const RECORD_NOUNS: Readonly<Record<string, string>> = {
  RCA: 'investigation',
  Tenant: 'plant',
  USER: 'user session',
  UserScope: 'access grant',
  AppSettings: 'application setting',
};

const AUTO_ENTRY = /^(CREATE|UPDATE|DELETE|READ) (\S+)(?: "([^"]*)")?(.*)$/;

const ACRONYMS = /\b(rca|oee|pla|fx|mqtt|pi|csv)\b/g;

/** The singular of a route name's last word: "policies" → "policy", "statuses" → "status", "causes" → "cause". */
function singularOf(words: string): string {
  if (words.endsWith('ies')) return `${words.slice(0, -3)}y`;
  if (/(status|ss|x)es$/.test(words)) return words.slice(0, -2);
  return /[^su]s$/.test(words) ? words.slice(0, -1) : words;
}

/**
 * `ProductionPlan` → "production plan", `Exports` (a route name) → "export", `RcaPolicies` → "RCA policy",
 * `RCAAction` → "RCA action": an acronym followed by a word splits before the word (UI review 63.5).
 */
function recordNoun(type: string): string {
  if (RECORD_NOUNS[type]) return RECORD_NOUNS[type];
  const words = type
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase();
  return singularOf(words).replace(ACRONYMS, (word) => word.toUpperCase());
}

/** The parts a screen shows of an entry's summary (see `AuditEntryV2View`). */
export interface AuditSummaryParts {
  message: string | null;
  recordName: string | null;
  summaryRest: string | null;
}

const NO_SUMMARY: AuditSummaryParts = {
  message: null,
  recordName: null,
  summaryRest: null,
};

/**
 * The sub-resource note an automatic entry ends with (`resolveAuditTarget`): ` [actions <child id>]` when a
 * record was written under its parent, ` [approve]` when the route acted on the parent itself.
 */
const SUBRESOURCE_NOTE = /\[([a-z][a-z-]*)( \S+)?\]\s*$/;

interface Subresource {
  kind: string;
  /** whether another record (the child) was written: the entry's name is then the child's, not the parent's */
  child: boolean;
}

function subresourceOf(tail: string): Subresource | null {
  const match = SUBRESOURCE_NOTE.exec(tail);
  return match ? { kind: match[1], child: Boolean(match[2]) } : null;
}

/** The things written under a record, named by the route's segment (UI review 63.6). */
const SUBRESOURCE_NOUNS: Readonly<Record<string, string>> = {
  actions: 'action',
  causes: 'cause',
  links: 'link',
  attachments: 'attachment',
  analyses: 'analysis',
};

const UNDER_WORDS: Readonly<Record<string, readonly [string, string]>> = {
  CREATE: ['Added', 'to'],
  UPDATE: ['Changed', 'of'],
  DELETE: ['Removed', 'from'],
};

/** "Added action to investigation", "Changed state of investigation"; null for other writes under a record. */
function underPhrase(
  verb: string,
  kind: string,
  parent: string,
): string | null {
  if (kind === 'transitions') return `Changed state of ${parent}`;
  const noun = SUBRESOURCE_NOUNS[kind];
  const words = UNDER_WORDS[verb];
  return noun && words ? `${words[0]} ${noun} ${words[1]} ${parent}` : null;
}

/**
 * Actions a route may end in (`POST /v2/valuation-rates/:id/approve`), in the words a summary names them: such a
 * write is stored as a create, but it acted on the record (63.6 follow-up).
 */
const ROUTE_ACTIONS: Readonly<Record<string, string>> = {
  approve: 'Approved',
  reject: 'Rejected',
  submit: 'Submitted',
  return: 'Returned',
  publish: 'Published',
  unpublish: 'Unpublished',
  retire: 'Retired',
  restore: 'Restored',
  revoke: 'Revoked',
  revise: 'Revised',
  retract: 'Retracted',
  reopen: 'Reopened',
  close: 'Closed',
  complete: 'Completed',
  accept: 'Accepted',
  dismiss: 'Dismissed',
  resolve: 'Resolved',
  activate: 'Activated',
  certify: 'Certified',
  lock: 'Locked',
  verify: 'Verified',
};

const ROUTE_WORD = /^[a-z][a-z-]*$/;

/** The route of an automatic entry's technical tail (` via API POST /api/v2/…`), as segments after the version. */
function tailSegments(tail: string): string[] {
  const path = / via API [A-Z]+ (\S+)/.exec(tail)?.[1] ?? '';
  return path
    .split('?')[0]
    .replace(/^\/?api\/?/, '')
    .replace(/^v\d+\//, '')
    .split('/')
    .filter(Boolean);
}

/**
 * "Approved valuation rate", "Approved loss accounting version" (`/loss-accounting/versions/:id/approve`: the
 * collection under the record's route names it whole); null when the route does not end in an action.
 */
function routeActionPhrase(tail: string, parent: string): string | null {
  const segments = tailSegments(tail);
  const action =
    segments.length > 1 ? ROUTE_ACTIONS[segments[segments.length - 1]] : null;
  if (!action) return null;
  const nested =
    segments.length === 4 && ROUTE_WORD.test(segments[1])
      ? ` ${singularOf(segments[1].replace(/-/g, ' '))}`
      : '';
  return `${action} ${parent}${nested}`;
}

const joined = (...parts: Array<string | null>): string =>
  parts.filter((part): part is string => Boolean(part)).join(' · ');

/**
 * An automatic entry in words (QA audit: `CREATE Exports "unknown"`): "Created export · Period summary
 * CSV"; an unknown or id-only name is left out. A write under a record names what it added (63.6), an
 * action on a record names the action ("Approved valuation rate", 63.6 follow-up).
 */
function autoEntryParts(text: string, tail: string): AuditSummaryParts {
  const match = AUTO_ENTRY.exec(text);
  if (!match) return { message: text, recordName: null, summaryRest: text };
  const [, verb, type, label, rest] = match;
  const name = label && label !== 'unknown' && label !== '…' ? label : null;
  const under = subresourceOf(tail);
  const recordName = under?.child ? null : name;
  const parent = recordNoun(type);
  const phrase =
    (under ? underPhrase(verb, under.kind, parent) : null) ??
    routeActionPhrase(tail, parent);
  if (phrase) {
    const childName = under?.child ? name : null;
    return {
      message: joined(phrase, name) + rest,
      recordName,
      summaryRest: joined(phrase, childName) + rest,
    };
  }
  const message = joined(`${AUTO_VERBS[verb]} ${parent}`, name) + rest;
  return {
    message,
    recordName,
    summaryRest: under?.child ? message : rest.trim() || null,
  };
}

/**
 * The summary a screen shows, in parts: the automatic entries' technical tail (` via API PATCH /api/...`)
 * and record ids are left out (the full details stay on the entry's page and in the CSV export), and their
 * raw verb and type read as words.
 */
export function auditSummaryParts(message: string | null): AuditSummaryParts {
  if (!message) return NO_SUMMARY;
  const at = message.indexOf(' via API ');
  const head = at < 0 ? message : message.slice(0, at);
  const text = head
    .replace(new RegExp(` "${UUID.source}"`, 'gi'), '')
    .replace(UUID, '…')
    .trim();
  if (!text) return NO_SUMMARY;
  return autoEntryParts(text, at < 0 ? '' : message.slice(at));
}

/** The one-line summary of an entry (see `auditSummaryParts`). */
export function readableSummary(message: string | null): string | null {
  return auditSummaryParts(message).message;
}

export function toAuditEntryView(
  entry: AuditLog,
  names: ReadonlyMap<string, string>,
): AuditEntryV2View {
  const details = parseAuditDetails(entry.details);
  const summary = auditSummaryParts(details.message);
  return {
    id: entry.id,
    timestamp: new Date(entry.timestamp).toISOString(),
    actorId: entry.userId,
    actorName: names.get(entry.userId) ?? details.userName,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    message: summary.message,
    recordName: summary.recordName,
    summaryRest: summary.summaryRest,
    details: details.pretty,
  };
}
