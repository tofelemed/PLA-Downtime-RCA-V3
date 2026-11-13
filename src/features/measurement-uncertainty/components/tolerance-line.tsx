import type { UseQueryResult } from '@tanstack/react-query';
import type { ToleranceInForceView } from '@/api/v2/types/uncertainty';
import { Button } from '@/components/ui/button';
import { useNumberFormat, type NumberFormat } from '@/features/ux-kit/use-number-format';
import { useCalendarPreference } from '@/lib/dates';
import { budgetInstant } from '../model/budget-dates';

/** "absolute 1.000 t · from pellet_outlet", "5 % · not from a budget", "none (zero)": the tolerance's size and origin. */
function sizeText(t: ToleranceInForceView, format: NumberFormat): string {
  if (t.mode === 'zero') return 'none (zero)';
  const origin = t.justification?.found ? `from ${t.justification.boundary}` : 'not from a budget';
  if (t.mode === 'percent') return `${format.text(`${t.value} %`)} · ${origin}`;
  const uom = t.justification?.uom ? ` ${t.justification.uom}` : '';
  return `absolute ${format.decimal(String(t.value), 3)}${uom} · ${origin}`;
}

/**
 * The card's first line (page 38 ruling 24, Ask 2): "Tolerance in force: absolute 1.000 t · from pellet_outlet ·
 * version 3 since 14 Oct 06:00" — the server's version and value, formatted only.
 */
export function ToleranceLine({ query, timezone }: { query: UseQueryResult<ToleranceInForceView>; timezone: string }) {
  const format = useNumberFormat();
  const pref = useCalendarPreference();
  if (query.isError) {
    return (
      <p className="flex flex-wrap items-center gap-2 text-sm" data-testid="tolerance-in-force" role="status">
        <span>The unit’s tolerance in force could not be read.</span>
        <Button type="button" size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button>
      </p>
    );
  }
  const t = query.data;
  if (!t) return null;
  const version = t.version === null ? '' : ` · ${t.scope === 'plant' ? 'plant-wide version' : 'version'} ${t.version}${t.effectiveFrom ? ` since ${budgetInstant(t.effectiveFrom, timezone, pref)}` : ''}`;
  return (
    <p className="text-sm" data-testid="tolerance-in-force">
      <span><span className="font-medium">Tolerance in force:</span> {sizeText(t, format)}{version}</span>
    </p>
  );
}
