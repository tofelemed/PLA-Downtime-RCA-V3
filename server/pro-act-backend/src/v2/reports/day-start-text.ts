const HH_MM = /^\d{2}:\d{2}$/;

/**
 * A day start as the report responses have always written it, `HH:MM:SS` (ruling c1, Task 1.9): the plant
 * clock keeps `HH:MM` internally; only the response boundary adds the seconds.
 */
export function responseDayStart(dayStart: string): string {
  return HH_MM.test(dayStart) ? `${dayStart}:00` : dayStart;
}
