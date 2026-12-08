import { CLOSE_STATE_LABELS } from '@/features/month-close/model/close-labels';
import { caseStatusTone, statusLabel } from '@/features/rca/model/rca-labels';
import {
  ADJUSTMENT_STATE_TONES,
  CHANGE_PROPOSAL_STATE_LABELS,
  CHANGE_PROPOSAL_TONES,
  DISPOSITION_STATE_TONES,
  GRID_WORKFLOW_LABELS,
  GRID_WORKFLOW_TONES,
  humanize,
  labelOf,
  MONTH_CLOSE_STATE_TONES,
  VERSION_STATE_LABELS,
  VERSION_STATE_TONES,
} from '@/features/ux-kit/labels';
import { toneOf, type StatusTone } from '@/features/ux-kit/status-tone';

/** Versioned master data and plans: the version badge ("Draft", "Submitted for approval"). */
export const VERSION_KINDS: ReadonlySet<string> = new Set([
  'profile', 'rate', 'valuation-rate', 'transition-standard', 'unit-stream', 'flow-route', 'unit-impact-rule', 'unit-plant-total', 'demand-status', 'plan',
]);
const MONTH_KINDS: ReadonlySet<string> = new Set(['month-materiality', 'month-finance', 'month-lock']);
/** Policy and rule versions decided in the inbox: source priority, loss accounting, source status rules, valuation policy. */
const POLICY_KINDS: ReadonlySet<string> = new Set(['source-authority', 'loss-accounting', 'source-status', 'valuation-policy']);
/**
 * A pending "Proposed" waits for a decision, as a proposed disposition and a submitted version do: info with its glyph
 * on every kind (UI review 41.9, design system §13 rule 5: one status, one word, one colour). A draft stays neutral.
 */
const POLICY_STATE_TONES: Readonly<Record<string, StatusTone>> = { proposed: 'info', draft: 'neutral', approved: 'success', rejected: 'neutral' };
/** The period workflow states the period badge knows. */
export const PERIOD_STATES: ReadonlySet<string> = new Set(['none', 'draft', 'in_review', 'stale', 'approved']);

export interface StateLook {
  tone: StatusTone;
  word: string;
}

/** The RCA status as stored ("Closure Review"); the inbox may send it in snake case. */
const rcaStatusOf = (state: string) => (state === 'closure_review' ? 'Closure Review' : state);

/**
 * Word and tone of a pending record's state from the app's own maps, chosen by workflow (page 41 ruling 7): versions,
 * the period workflow ("In review (inputs changed)", never "Stale"), proposals, dispositions, investigations and the
 * month steps, the policy versions; the server's word in neutral for the rest.
 */
export function approvalStateLook(kind: string, state: string): StateLook {
  if (VERSION_KINDS.has(kind)) return { tone: toneOf(VERSION_STATE_TONES, state), word: labelOf(VERSION_STATE_LABELS, state) };
  if (kind === 'period-review' && PERIOD_STATES.has(state)) return { tone: toneOf(GRID_WORKFLOW_TONES, state), word: labelOf(GRID_WORKFLOW_LABELS, state) };
  if (kind === 'adjustment') return { tone: toneOf(ADJUSTMENT_STATE_TONES, state), word: humanize(state) };
  if (kind === 'disposition') return { tone: toneOf(DISPOSITION_STATE_TONES, state), word: humanize(state) };
  if (POLICY_KINDS.has(kind)) return { tone: toneOf(POLICY_STATE_TONES, state), word: humanize(state) };
  if (kind === 'change-proposal') return { tone: toneOf(CHANGE_PROPOSAL_TONES, state), word: labelOf(CHANGE_PROPOSAL_STATE_LABELS, state) };
  if (kind === 'rca-closure') return { tone: caseStatusTone(rcaStatusOf(state)), word: statusLabel(rcaStatusOf(state)) };
  if (MONTH_KINDS.has(kind)) return { tone: toneOf(MONTH_CLOSE_STATE_TONES, state), word: labelOf(CLOSE_STATE_LABELS, state) };
  return { tone: 'neutral', word: humanize(state) };
}
