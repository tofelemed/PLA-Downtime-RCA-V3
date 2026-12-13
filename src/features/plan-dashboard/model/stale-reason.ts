import { humanize } from '@/features/ux-kit/labels';

/**
 * The server's recalculation triggers in words (UI review 10.3, X21). The server stores the stale reason as a sentence
 * with the code in brackets ("inputs changed after submission (loss_event_changed)"); a code not listed is humanized.
 */
const TRIGGER_LABELS: Readonly<Record<string, string>> = {
  loss_event_changed: 'loss event changed',
  stop_incidents_changed: 'stops changed',
  adjustment_approved: 'actuals adjustment approved',
  lot_disposition_approved: 'product disposition approved',
  plan_baseline_changed: 'plan changed',
  profile_baseline_changed: 'rates changed',
  calendar_republished: 'calendar republished',
  valuation_policy_changed: 'valuation policy changed',
  fx_rate_changed: 'exchange rate changed (before USD only)', // stored history (USD only)
  demand_status_changed: 'demand status changed',
  baseline_correction_approved: 'baseline correction approved',
  unit_state_mapping_changed: 'unit state mapping changed',
  report_import: 'report imported',
  manual_recompute: 'recalculated',
  manual_recalculate: 'recalculated',
};

const STALE_LEAD = 'Inputs changed after submission';

/** The code inside the trailing brackets of the server's sentence, else the whole text (a bare code). */
const triggerCodeOf = (reason: string): string => /\(([^()]+)\)\s*$/.exec(reason)?.[1]?.trim() ?? reason.trim();

/** "loss event changed": what changed, from the stored stale reason; null without one. */
export function staleReasonText(staleReason: string | null): string | null {
  if (!staleReason) return null;
  const code = triggerCodeOf(staleReason);
  return TRIGGER_LABELS[code] ?? humanize(code).toLowerCase();
}

/** A server sentence ending in a bracketed trigger code, with the code in words: "… (loss_event_changed)" → "… (loss event changed)". */
export function withTriggerWords(text: string): string {
  return text.replace(/\(([a-z0-9]+(?:_[a-z0-9]+)+)\)\s*$/, (_match, code: string) => `(${TRIGGER_LABELS[code] ?? humanize(code).toLowerCase()})`);
}

/** "Inputs changed after submission (loss event changed)": the period history's reason of a stale action. */
export function staleSentence(staleReason: string | null): string {
  const what = staleReasonText(staleReason);
  return what ? `${STALE_LEAD} (${what})` : STALE_LEAD;
}

/** The server's stale sentence, stored as a stale action's reason or carried into a reopen's reason. */
const SERVER_SENTENCE = /^inputs changed after submission/i;

/** A history row's reason: the stale sentence in words (no code), any other reason as written, "—" without one. */
export function historyReason(action: string, reason: string | null): string {
  if (reason && (action === 'stale' || SERVER_SENTENCE.test(reason))) return staleSentence(reason);
  return reason ?? '—';
}
