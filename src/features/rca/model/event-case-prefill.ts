/** Facts of the investigated event, already turned into display text by the screen. */
export interface EventCaseFacts {
  /** the event's kind in glossary words: "Stop" for a downtime event, else its label ("Production loss") */
  kind: string;
  unitName: string;
  /** asset name, or null when the event has no asset */
  assetName: string | null;
  /** reason code name, or null when the event is not coded yet */
  reasonName: string | null;
  /** on screen, short plant form: "17 Oct 08:00–10:45", "12 Nov 07:27 – ongoing" */
  span: string;
  /** stored text keeps the year (ruling 9): start in plant time, "17 Oct 2026 08:00" */
  storedStart: string;
  /** end in plant time with the year, or null while the event is ongoing */
  storedEnd: string | null;
  /** duration text (e.g. "2 h 45 min"), or null when unknown */
  duration: string | null;
}

const TITLE_MAX = 255;

/** Editable title of a case opened from an event: "HDPE Extruder 1 · Gearbox failure · 17 Oct 2026 08:00". */
export function eventCaseTitle(facts: EventCaseFacts): string {
  return [facts.unitName, facts.reasonName ?? facts.kind, facts.storedStart].join(' · ').slice(0, TITLE_MAX);
}

/** Editable problem statement from the event facts only (no judgement about the cause). */
export function eventCaseProblem(facts: EventCaseFacts): string {
  const where = facts.assetName ? `${facts.unitName}, ${facts.assetName}` : facts.unitName;
  const when = facts.storedEnd ? `from ${facts.storedStart} to ${facts.storedEnd}` : `since ${facts.storedStart} (ongoing)`;
  const length = facts.duration ? `, ${facts.duration}` : '';
  const reason = facts.reasonName ? `Reason recorded: ${facts.reasonName}.` : 'No reason recorded yet.';
  return `${facts.kind} on ${where} ${when}${length}. ${reason}`;
}
