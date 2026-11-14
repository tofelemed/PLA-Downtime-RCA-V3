import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { CursorCodec, invalidCursor } from './cursor-codec';
import { SortDirection } from './sort-spec';

export interface KeysetOptions {
  alias: string;
  /** entity property of a timestamp column; `id` is the tiebreak unless `tiebreak` names another */
  property: string;
  /**
   * entity property breaking ties (default `id`), unique among the query's rows: e.g. the plan id of a list with one
   * version per plan, so a plan keeps its place when it gets a new version (owner D25, page 33)
   */
  tiebreak?: string;
  direction: SortDirection;
  cursor?: string;
  limit: number;
  /**
   * id of a row to open (deep link): on the first page (no cursor) the page starts at that row — a keyset
   * seek to its stored sort key — so it is the page containing the row; `nextCursor` continues after it. A
   * row outside the query's filters or scope is ignored (the first page is returned).
   */
  focus?: string;
}

/** The stored sort value of the page's last row at full (microsecond) precision, as text. */
async function exactSortValue<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  column: string,
  id: string,
): Promise<string | null> {
  const metadata = qb.expressionMap.mainAlias?.metadata;
  if (!metadata) return null;
  const rows: Array<{ value: string | null }> = await qb.connection.query(
    `SELECT "${column}"::text AS "value" FROM ${metadata.tablePath
      .split('.')
      .map((part) => `"${part}"`)
      .join('.')} WHERE "id" = $1`,
    [id],
  );
  return rows[0]?.value ?? null;
}

/** The sort column and tiebreak column of a page, as `"alias"."column"`. */
interface KeysetKeys {
  sortKey: string;
  tieKey: string;
  direction: SortDirection;
}

/** The column of an entity property; an unknown property fails loudly. */
function columnOf<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  property: string,
): string {
  const column =
    qb.expressionMap.mainAlias?.metadata.findColumnWithPropertyName(
      property,
    )?.databaseName;
  if (!column) throw new Error(`keysetPage: unknown property ${property}`);
  return column;
}

/** Starts the page at the focus row: `(column, tiebreak) >= (its stored key)` in the sort direction. */
async function seekFocus<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  seek: KeysetKeys & { alias: string; focus: string },
): Promise<void> {
  const row = await qb
    .clone()
    .andWhere(`"${seek.alias}"."id" = :keysetFocusId`, {
      keysetFocusId: seek.focus,
    })
    .select(`${seek.sortKey}::text`, 'value')
    .addSelect(`${seek.tieKey}::text`, 'tie')
    .getRawOne<{ value: string | null; tie: string | null }>();
  if (!row?.value) return;
  const op = seek.direction === 'ASC' ? '>=' : '<=';
  qb.andWhere(
    `(${seek.sortKey}, ${seek.tieKey}) ${op} (CAST(:keysetFocusAt AS timestamptz), :keysetFocusTie)`,
    { keysetFocusAt: row.value, keysetFocusTie: row.tie },
  );
}

/** Continues after the cursor: `(column, tiebreak) < (cursor)` descending, `>` ascending. */
function seekCursor<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  keys: KeysetKeys,
  cursor: string,
): void {
  const { sortValue, id } = CursorCodec.decode(cursor);
  if (typeof sortValue !== 'string') throw invalidCursor();
  const op = keys.direction === 'ASC' ? '>' : '<';
  qb.andWhere(
    `(${keys.sortKey}, ${keys.tieKey}) ${op} (CAST(:keysetAt AS timestamptz), :keysetId)`,
    { keysetAt: sortValue, keysetId: id },
  );
}

/** The tiebreak value of a row, which the cursor carries beside the sort value. */
function tieOf(row: ObjectLiteral, tiebreak: string): string {
  const tie: unknown = row[tiebreak];
  if (typeof tie !== 'string')
    throw new Error(`keysetPage: tiebreak ${tiebreak} is not a string`);
  return tie;
}

/**
 * One keyset page (CONVENTIONS §4) over a timestamp sort column: applies the cursor as a row comparison
 * `(column, tiebreak) < (cursor)`, orders by the raw `(column, tiebreak)` in one direction — so a
 * `(…, column, tiebreak)` index serves the page (DB-02 / DB-06) — fetches `limit + 1` and encodes the next
 * cursor with the stored value at microsecond precision, so rows sharing a millisecond are neither
 * skipped nor repeated. The tiebreak is the row id unless `tiebreak` names another unique property.
 * Cursors written before (milliseconds, ISO) still decode.
 */
export async function keysetPage<T extends ObjectLiteral & { id: string }>(
  qb: SelectQueryBuilder<T>,
  options: KeysetOptions,
): Promise<{ items: T[]; nextCursor: string | null }> {
  const { alias, property, direction } = options;
  const tiebreak = options.tiebreak ?? 'id';
  const column = columnOf(qb, property);
  const keys: KeysetKeys = {
    sortKey: `"${alias}"."${column}"`,
    tieKey: `"${alias}"."${columnOf(qb, tiebreak)}"`,
    direction,
  };
  if (!options.cursor && options.focus) {
    await seekFocus(qb, { ...keys, alias, focus: options.focus });
  }
  if (options.cursor) seekCursor(qb, keys, options.cursor);
  const rows = await qb
    .orderBy(keys.sortKey, direction)
    .addOrderBy(keys.tieKey, direction)
    .limit(options.limit + 1)
    .getMany();
  const items = rows.slice(0, options.limit);
  const last = items[items.length - 1];
  const more = rows.length > options.limit && last;
  const value = more ? await exactSortValue(qb, column, last.id) : null;
  const nextCursor =
    more && value
      ? CursorCodec.encode({ sortValue: value, id: tieOf(last, tiebreak) })
      : null;
  return { items, nextCursor };
}

/**
 * Cursor positioned at one row (`id`) of a `keysetPage` sort, with the stored sort value at microsecond
 * precision: lets a filtered scan stop in the middle of a fetched page and resume right after that row.
 */
export async function keysetCursorAt<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  property: string,
  id: string,
): Promise<string | null> {
  const column =
    qb.expressionMap.mainAlias?.metadata.findColumnWithPropertyName(
      property,
    )?.databaseName;
  if (!column) throw new Error(`keysetCursorAt: unknown property ${property}`);
  const value = await exactSortValue(qb, column, id);
  return value ? CursorCodec.encode({ sortValue: value, id }) : null;
}
