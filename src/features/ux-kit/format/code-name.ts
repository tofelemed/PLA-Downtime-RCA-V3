/** true when the code only repeats the name (case and outer spaces aside), so it is not shown twice */
export function codeRepeatsName(record: { code: string; name: string }): boolean {
  return !record.code.trim() || record.code.trim().toLowerCase() === record.name.trim().toLowerCase();
}

/**
 * The one way a record with a code is named in a picker, tree or sentence (QA L2; owner 10 Dec): the name first, the
 * code after it as the secondary part ("HDPE Extruder 1 · Extruder1"), and the name alone when the code repeats it.
 * Pages that can style text use CodeNameText, which mutes the code. Tables keep the name alone in their name column.
 */
export function codeNameLabel(record: { code: string; name: string }): string {
  return codeRepeatsName(record) ? record.name : `${record.name} · ${record.code}`;
}
