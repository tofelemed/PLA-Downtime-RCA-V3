const LEDGER_NOTE = 'Plan ledger.';
const DECLARED_NOTE = 'Plan ledger of declared losses: Target and Actual are the figures OT declares.';
const DAY_NOTE = ' Each row is one plant day.';

/**
 * The grid's ledger and regime in words, for "What it shows" of its help (UI review 9.11): no formula here, they are
 * said once under "How the figures fit together".
 */
export function gridNote(mode: { isDay: boolean; isDeclared: boolean }): string {
  return (mode.isDeclared ? DECLARED_NOTE : LEDGER_NOTE) + (mode.isDay ? DAY_NOTE : '');
}
