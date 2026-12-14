import type { ReliabilityFormat } from '../shared/use-reliability-format';
import type { PolicySummaryRow } from './policy-summary';
import { TripReasonsText } from './trip-reasons-text';

/** "ELEC-MTR: 30 s · PUMP: 0 s", or "None (the threshold applies to every asset)". */
export function classesText(classes: ReadonlyArray<readonly [string, number]>, duration: (seconds: number) => string): string {
  return classes.length ? classes.map(([name, seconds]) => `${name}: ${duration(seconds)}`).join(' · ') : 'None (the threshold applies to every asset)';
}

/** The micro-stop settings as label/value rows: the card's summary and the review step. */
export function microStopRows(view: { seconds: number; classes: ReadonlyArray<readonly [string, number]>; tripCodes: readonly string[] }, format: Pick<ReliabilityFormat, 'duration'>, names: (code: string) => string): PolicySummaryRow[] {
  return [
    { label: 'Threshold', value: format.duration(view.seconds) },
    { label: 'Per asset class', value: classesText(view.classes, format.duration) },
    { label: 'Trip reasons', value: <TripReasonsText codes={view.tripCodes} names={names} /> },
  ];
}
