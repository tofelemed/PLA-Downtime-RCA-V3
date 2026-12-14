import type { NotificationView } from '@/api/v2/types/notifications';
import { plural } from '@/features/ux-kit/format/plural';
import { formatOperationalDate, formatShortDate, toDigits, type CalendarDisplayOptions } from '@/lib/dates';
import { actionHrefOf } from '@/features/rca/model/action-anchor';

/** Same shape as `NotificationText` in `notification-text.ts` (kept separate to avoid an import cycle). */
interface ReminderText {
  title: string;
  body: string;
  href: string | null;
}

export const WORK_REMINDER_KINDS = ['rca_action_due', 'rca_action_overdue', 'task_due', 'task_overdue', 'uncoded_backlog', 'long_open_stop'] as const;

/** Feed alerts (P3 3.7, I15), no longer raised since 12 Dec 2026: kept so stored ones still read (history). */
export const FEED_ALERT_KINDS = ['feed_gateway_offline', 'feed_pla_missing', 'feed_pla_unconfirmed'] as const;

const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value : null);
const countOf = (value: unknown) => (typeof value === 'number' ? value : 0);
const stopsText = (value: unknown, pref: CalendarDisplayOptions) => plural(countOf(value), 'stop', 'stops', (n) => toDigits(String(n), pref.digits));

const levelOf = (detail: Record<string, unknown>) => (typeof detail.level === 'number' ? detail.level : 0);

/** RCA action / task due soon, overdue, or escalated after a week overdue (backend `work-item-reminders.ts`). */
function workItemText(n: NotificationView): ReminderText {
  const d = n.detail;
  const isAction = n.entityType === 'rca_action';
  const noun = isAction ? 'Corrective action' : 'Task';
  const level = levelOf(d);
  const title = level === 0 ? `${noun} due soon` : level === 1 ? `${noun} overdue` : `${noun} overdue — escalated to you`;
  const caseTitle = text(d.caseTitle);
  const body = [text(d.title) ?? noun, caseTitle ? `in “${caseTitle}”` : null].filter(Boolean).join(' ');
  const rcaId = text(d.rcaId);
  const href = isAction ? (rcaId ? actionHrefOf(rcaId, n.entityId) : null) : `/tasks/${encodeURIComponent(n.entityId)}`;
  return { title, body, href };
}

/** A stop still running past 2 h (level 1) or 8 h (level 2) — the hours are the server's message. */
function longStopText(n: NotificationView): ReminderText {
  const d = n.detail;
  const where = text(d.unitName) ?? 'Unit';
  return {
    title: levelOf(d) > 1 ? 'Long stop still running (escalated)' : 'Long stop still running',
    body: `${where}: ${text(d.message) ?? 'stop still running'}`,
    href: `/events/${encodeURIComponent(n.entityId)}`,
  };
}

/** Uncoded stops of a unit and production day waiting for a reason. */
function backlogText(n: NotificationView, pref: CalendarDisplayOptions): ReminderText {
  const d = n.detail;
  const day = text(d.localDate);
  const where = [text(d.unitName) ?? 'Unit', day ? formatOperationalDate(day, pref) : null].filter(Boolean).join(' · ');
  const unitId = text(d.unitId) ?? n.entityId;
  return {
    title: levelOf(d) > 1 ? 'Uncoded stops still waiting (escalated)' : 'Uncoded stops waiting',
    body: `${where}: ${stopsText(d.stops, pref)} waiting for a reason`,
    href: `/events?units=${encodeURIComponent(unitId)}&coding=uncoded`,
  };
}

/** The plant date (`formatShortDate`, plant calendar and digits) and shift of a feed alert, after its unit. */
function feedWhere(d: Record<string, unknown>, pref: CalendarDisplayOptions): string {
  const day = text(d.productionDate);
  return [text(d.unitCode) ?? 'Unit', day ? formatShortDate(day, pref) : null, text(d.shiftName)].filter(Boolean).join(' · ');
}

/**
 * The feed alerts were removed on 12 Dec 2026 and are no longer raised; stored ones still read in plain words (history).
 * An unconfirmed declaration still opens its event; the others open the connection page.
 */
function feedAlertText(n: NotificationView, pref: CalendarDisplayOptions): ReminderText {
  const d = n.detail;
  const connectionId = text(d.connectionId);
  const connectionHref = connectionId ? `/connectivity/connections/${encodeURIComponent(connectionId)}` : null;
  if (n.kind === 'feed_gateway_offline') {
    return { title: 'MQTT feed stopped reporting', body: 'PLA and downtime messages may have arrived late', href: connectionHref };
  }
  if (n.kind === 'feed_pla_missing') {
    return { title: 'PLA message missing', body: `${feedWhere(d, pref)}: no PLA message arrived`, href: connectionHref };
  }
  const eventId = text(d.eventId);
  return {
    title: 'PLA declaration not confirmed',
    body: `${feedWhere(d, pref)}: the declaration was not confirmed`,
    href: eventId ? `/events/${encodeURIComponent(eventId)}` : connectionHref,
  };
}

export function isWorkReminder(kind: string): boolean {
  return (WORK_REMINDER_KINDS as readonly string[]).includes(kind) || (FEED_ALERT_KINDS as readonly string[]).includes(kind);
}

/** Text of the item 6 reminders and the feed alerts; the counts, levels and dates come from the server's detail. */
export function workReminderText(n: NotificationView, pref: CalendarDisplayOptions): ReminderText {
  if ((FEED_ALERT_KINDS as readonly string[]).includes(n.kind)) return feedAlertText(n, pref);
  if (n.kind === 'long_open_stop') return longStopText(n);
  if (n.kind === 'uncoded_backlog') return backlogText(n, pref);
  return workItemText(n);
}
