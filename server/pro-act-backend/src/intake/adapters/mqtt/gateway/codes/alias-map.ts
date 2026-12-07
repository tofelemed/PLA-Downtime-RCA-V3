/** The code fields of contract 1.0 a connection may alias (06 §4.2, `mqtt_code_aliases.field`). */
export const CODE_FIELDS = [
  'unit',
  'equipment',
  'reason',
  'shift',
  'product',
] as const;
export type CodeField = (typeof CODE_FIELDS)[number];

/** One alias: the plant's code (`targetCode`) for a code the gateway sends (`sourceCode`). */
export interface AliasEntry {
  field: CodeField;
  sourceCode: string;
  targetCode: string;
}

/** The aliases of one connection, by field and lower-cased source code. */
export type AliasMap = ReadonlyMap<string, string>;

const keyOf = (field: CodeField, code: string): string =>
  `${field}:${code.toLowerCase()}`;

/** The map of `entries`; the first entry of a field and source code wins (the unique index allows one). */
export function aliasMapOf(entries: readonly AliasEntry[]): AliasMap {
  const map = new Map<string, string>();
  for (const entry of entries) {
    const key = keyOf(entry.field, entry.sourceCode);
    if (!map.has(key)) map.set(key, entry.targetCode);
  }
  return map;
}

/** The plant's code for `code` of `field` (case-insensitive); `code` itself when no alias names it. */
export function applyAlias(
  map: AliasMap,
  field: CodeField,
  code: string,
): string {
  return map.get(keyOf(field, code)) ?? code;
}
