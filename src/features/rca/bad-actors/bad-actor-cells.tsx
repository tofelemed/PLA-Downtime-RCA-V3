import { Link } from 'react-router-dom';
import type { BadActorItemView, BadActorReportView } from '@/api/v2/types/bad-actors';
import { usePlantDates } from '@/features/codes-admin/hooks/use-plant-dates';
import { currencyDigits } from '@/features/display-currency/money-format';
import { DurationText } from '@/features/ux-kit/duration-text';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { BAD_ACTOR_TRIGGER_TONES } from '@/features/ux-kit/labels/status-tones';
import { NumberText } from '@/features/ux-kit/number-text';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { useCalendarPreference } from '@/lib/dates';
import { EventRcaChip } from '../components/event-rca-chip';
import { StartRcaLink } from '../components/start-rca-link';
import { assetText, badActorEventsHref, badActorStartRca, firedText, rcaStateOfTrigger, TRIGGER_LABELS } from './bad-actor-model';

/** Where an open recommendation is settled: RCA analysis › Recommended (Ask 21-2). */
const RECOMMENDED_HREF = '/rca?tab=recommended';

/** The asset, "CODE · Name", opens its unplanned stops of the review window (rulings S8, 21.7); name and target kept. */
export function AssetLink({ item, report }: { item: BadActorItemView; report: BadActorReportView }) {
  return (
    <Link
      to={badActorEventsHref(item, report)}
      className="font-medium text-primary underline-offset-2 hover:underline"
      data-testid="bad-actor-asset"
      data-key={item.key}
      aria-label={`${assetText(item)}: open its unplanned stops of the review window`}
    >
      {assetText(item)}
      <ExitGlyph />
    </Link>
  );
}

/** "(partly valued)", "(provisional exchange rate)": the value's hints, kept beside the figure. */
function ValueHints({ value }: { value: NonNullable<BadActorItemView['value']> }) {
  return (
    <>
      {value.status === 'mixed' && <span className="ml-1 text-xs text-muted-foreground">(partly valued)</span>}
      {value.fxProvisional && <span className="ml-1 text-xs text-warning">(provisional exchange rate)</span>}
    </>
  );
}

/**
 * The approved value as sent (ruling S7): the bare amount under the heading's currency, or with it (`withCurrency`, the
 * phone line); "Not valued" and "No approved value" stay words, never 0.
 */
export function ValueCell({ item, withCurrency = false }: { item: BadActorItemView; withCurrency?: boolean }) {
  const { value } = item;
  if (!value) return <span className="text-muted-foreground">No approved value</span>;
  const digits = currencyDigits(value.currency);
  return (
    <span data-testid="bad-actor-value" data-status={value.status}>
      {value.amount === null ? (
        <span className="text-muted-foreground">Not valued</span>
      ) : withCurrency ? (
        <Quantity value={value.amount} uom={value.currency} fractionDigits={digits} />
      ) : (
        <NumberText value={value.amount} fractionDigits={digits} />
      )}
      <ValueHints value={value} />
    </span>
  );
}

/** The approved lost quantity, bare under the heading's unit (ruling S7); "—" when the asset has none. */
export function QuantityCell({ item }: { item: BadActorItemView }) {
  return item.quantity === null ? '—' : <NumberText value={item.quantity} fractionDigits={QUANTITY_DIGITS} />;
}

/** "5 h 30 min of 4 h same-mode downtime (critical-asset limit)"; none without a rule. The limit as sent, already scaled by the policy’s factor. */
function TriggerFigure({ trigger }: { trigger: BadActorItemView['trigger'] }) {
  if (trigger.thresholdSeconds === null) return null;
  return (
    <span className="text-xs text-muted-foreground">
      <DurationText seconds={trigger.seconds} /> of <DurationText seconds={trigger.thresholdSeconds} /> same-mode downtime
      {trigger.criticalAsset ? ' (critical-asset limit)' : ''}
    </span>
  );
}

/**
 * The bad-actor trigger (ruling 21.6): a status badge from one tone map (warning when fired or over the limit, never
 * red), the figure against its limit and, once fired, when; two facts, so the date shows they differ.
 */
export function TriggerCell({ item }: { item: BadActorItemView }) {
  const { trigger } = item;
  const dates = usePlantDates();
  const preference = useCalendarPreference();
  const tone = toneOf(BAD_ACTOR_TRIGGER_TONES, trigger.state);
  const fired = firedText(trigger, { timeZone: dates.timezone, ...preference });
  return (
    <span className="flex flex-col gap-0.5" data-testid="bad-actor-trigger" data-state={trigger.state}>
      <StatusBadge tone={tone} icon={toneIcon(tone)} className="w-fit">
        {TRIGGER_LABELS[trigger.state] ?? trigger.state}
      </StatusBadge>
      <TriggerFigure trigger={trigger} />
      {fired && <span className="text-xs text-muted-foreground">{fired}</span>}
    </span>
  );
}

/**
 * The investigation (ruling 21.5): its chip ("Investigation linked" opens it; "Investigation recommended" opens RCA
 * analysis › Recommended) and, while none is linked, "Start investigation" as a flat row link for investigation writers.
 */
export function InvestigationCell({ item }: { item: BadActorItemView }) {
  const { trigger } = item;
  return (
    <span className="flex flex-col items-start gap-1">
      <EventRcaChip rcaState={rcaStateOfTrigger(trigger)} caseId={trigger.rcaId} recommendedHref={RECOMMENDED_HREF} />
      {!trigger.rcaId && <StartRcaLink flat context={badActorStartRca(item)} label={`Start investigation for ${assetText(item)}`} />}
    </span>
  );
}
