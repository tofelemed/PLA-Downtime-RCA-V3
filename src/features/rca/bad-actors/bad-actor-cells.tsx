import { Link } from 'react-router-dom';
import type { BadActorItemView, BadActorReportView } from '@/api/v2/types/bad-actors';
import { usePlantDates } from '@/features/codes-admin/hooks/use-plant-dates';
import { USD_DIGITS } from '@/features/ux-kit/format/money-format';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { BAD_ACTOR_TRIGGER_TONES } from '@/features/ux-kit/labels/status-tones';
import { NumberText } from '@/features/ux-kit/number-text';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';
import { useCalendarPreference } from '@/lib/dates';
import { EventRcaChip } from '../components/event-rca-chip';
import { StartRcaLink } from '../components/start-rca-link';
import { assetText, badActorEventsHref, badActorStartRca, firedText, rcaStateOfTrigger, TRIGGER_LABELS, triggerFigureText } from './bad-actor-model';

/** Where an open recommendation is settled: RCA analysis › Recommended (Ask 21-2). */
const RECOMMENDED_HREF = '/rca?tab=recommended';

/**
 * The row's name in the plain table text (the whole row opens, no link look); the link is the keyboard path. Cut to its
 * column with an ellipsis, the full name on hover (owner 16 Dec 2026: no wrapping, no scroller).
 */
const NAME_LINK_CLASS = 'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const CUT_CLASS = 'block max-w-[10rem] truncate';

/** The asset's unplanned stops of the review window: what the whole row opens (rulings S8, 21.7). */
const assetStopsTitle = (item: BadActorItemView) => `${assetText(item)}: open its unplanned stops of the review window`;

/**
 * The asset's name, the row's keyboard path to its unplanned stops of the review window (the whole row opens them).
 * One value per cell (owner 14 Dec 2026): the code has its own column; the code stands in only when there is no name.
 * `cut`: the wide table's cell, one line with an ellipsis (the full name is in its title).
 */
export function AssetLink({ item, report, cut = false }: { item: BadActorItemView; report: BadActorReportView; cut?: boolean }) {
  return (
    <Link to={badActorEventsHref(item, report)} className={cut ? `${CUT_CLASS} ${NAME_LINK_CLASS}` : NAME_LINK_CLASS} data-testid="bad-actor-asset" data-key={item.key} aria-label={assetStopsTitle(item)} title={assetStopsTitle(item)}>
      {item.assetName ?? item.assetCode ?? 'Unknown asset'}
    </Link>
  );
}

/** The asset's code, cut to its column with the full code on hover (owner 16 Dec 2026); "—" when it has none. */
export function CodeCell({ code }: { code: string | null }) {
  if (!code) return '—';
  return (
    <span className="block max-w-[7rem] truncate" title={code}>
      {code}
    </span>
  );
}

/** The failure mode's name, cut to its column with the full name on hover (owner 16 Dec 2026). */
export function ModeCell({ name }: { name: string }) {
  return (
    <span className="block max-w-[7rem] truncate" title={name}>
      {name}
    </span>
  );
}

/** "—" in the wide table with "No approved value" on its hover and for screen readers (owner 16 Dec 2026: the table fits). */
function NoValue() {
  return (
    <span className="text-muted-foreground" title="No approved value">
      <span aria-hidden>—</span>
      <span className="sr-only">No approved value</span>
    </span>
  );
}

/**
 * The approved value as sent (ruling S7): the bare amount under the heading's currency, or with it (`withCurrency`, the
 * phone line); "Not valued" and "No approved value" stay words, never 0; "(partly valued)" beside a mixed figure.
 */
export function ValueCell({ item, withCurrency = false }: { item: BadActorItemView; withCurrency?: boolean }) {
  const { value } = item;
  if (!value) return withCurrency ? <span className="text-muted-foreground">No approved value</span> : <NoValue />;
  return (
    <span data-testid="bad-actor-value" data-status={value.status}>
      {value.amount === null ? (
        <span className="text-muted-foreground">Not valued</span>
      ) : withCurrency ? (
        <Quantity value={value.amount} uom={value.currency} fractionDigits={USD_DIGITS} />
      ) : (
        <NumberText value={value.amount} fractionDigits={USD_DIGITS} />
      )}
      {value.status === 'mixed' && <span className="ml-1 text-muted-foreground">(partly valued)</span>}
    </span>
  );
}

/** The approved lost quantity, bare under the heading's unit (ruling S7); "—" when the asset has none. */
export function QuantityCell({ item }: { item: BadActorItemView }) {
  return item.quantity === null ? '—' : <NumberText value={item.quantity} fractionDigits={QUANTITY_DIGITS} />;
}

/**
 * The bad-actor trigger (ruling 21.6): one status badge from one tone map (warning when fired or over the limit, never
 * red); its figure against the limit and, once fired, when, on its hover and for screen readers (one value per cell).
 */
export function TriggerCell({ item }: { item: BadActorItemView }) {
  const { trigger } = item;
  const dates = usePlantDates();
  const preference = useCalendarPreference();
  const tone = toneOf(BAD_ACTOR_TRIGGER_TONES, trigger.state);
  const detail = [triggerFigureText(trigger, preference.digits), firedText(trigger, { timeZone: dates.timezone, ...preference })].filter(Boolean).join(' · ');
  return (
    <span className="inline-flex" data-testid="bad-actor-trigger" data-state={trigger.state} title={detail || undefined}>
      <StatusBadge tone={tone} icon={toneIcon(tone)} className="w-fit whitespace-nowrap">
        {TRIGGER_LABELS[trigger.state] ?? trigger.state}
      </StatusBadge>
      {detail && <span className="sr-only" data-testid="bad-actor-trigger-detail">: {detail}</span>}
    </span>
  );
}

/**
 * The investigation (ruling 21.5): its chip — "Investigation linked" opens it; "Investigation recommended" opens RCA
 * analysis › Recommended — or "—" when there is neither.
 */
export function InvestigationCell({ item }: { item: BadActorItemView }) {
  const state = rcaStateOfTrigger(item.trigger);
  if (state === 'none') return <span className="text-muted-foreground">—</span>;
  return <EventRcaChip rcaState={state} caseId={item.trigger.rcaId} recommendedHref={RECOMMENDED_HREF} />;
}

/**
 * "Investigate" as a grey row button while none is linked, for investigation writers (`/rca/new`, same params as before);
 * its name stays "Start investigation for …" (`stacked`: the phone line keeps the full words).
 */
export function StartCell({ item, stacked = false }: { item: BadActorItemView; stacked?: boolean }) {
  if (item.trigger.rcaId) return null;
  return <StartRcaLink size="xs" context={badActorStartRca(item)} label={`Start investigation for ${assetText(item)}`} text={stacked ? undefined : 'Investigate'} />;
}
