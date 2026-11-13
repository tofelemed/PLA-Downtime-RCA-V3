import type { RcaActionView, RcaCaseView } from '@/api/v2/types/rca';
import { plural } from '@/features/ux-kit/format/plural';

/** One step of the investigation checklist (shown with its state; the workflow gates are the server's). */
export interface ProgressStep {
  key: string;
  label: string;
  done: boolean;
  /** what the investigation has for this step, in counts and words (page 19 ruling 11); the step's rule is in the help */
  fact: string;
}

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Statement, charter, 2 team members"; what is missing is named after a semicolon ("Statement only; no charter, no team"). */
function definitionFact(rca: Pick<RcaCaseView, 'description' | 'teamCharter' | 'teamMemberIds'>): string {
  const members = rca.teamMemberIds.length;
  const parts: Array<[boolean, string, string]> = [
    [Boolean(rca.description), 'statement', 'no statement'],
    [Boolean(rca.teamCharter), 'charter', 'no charter'],
    [members > 0, plural(members, 'team member', 'team members'), 'no team'],
  ];
  const present = parts.filter(([has]) => has).map(([, word]) => word);
  const missing = parts.filter(([has]) => !has).map(([, , word]) => word);
  if (present.length === 0) return capitalized(missing.join(', '));
  const have = present.length === 1 && missing.length > 0 ? `${present[0]} only` : present.join(', ');
  return capitalized(missing.length > 0 ? `${have}; ${missing.join(', ')}` : have);
}

function analysisFact(rca: Pick<RcaCaseView, 'rootCause' | 'logicTree'>, hasToolRecord: boolean): string {
  if (rca.rootCause) return 'Root cause written down';
  return rca.logicTree.length > 0 || hasToolRecord ? 'A method has content; no root cause yet' : 'No method and no root cause yet';
}

function closureFact(status: string | null, approvedOn: string | undefined): string {
  if (status === 'Closed') return approvedOn ? `Approved ${approvedOn}` : 'Approved';
  return status === 'Closure Review' ? 'Requested; waiting for an independent manager approver' : 'Not requested';
}

/**
 * The investigation steps of v1's phase stepper (definition → data collection → analysis → actions → closure), read
 * from the case content. A guide for the team, not a rule (Ask 6 A): the done rules stay as they were and are told in
 * the Progress help; each step shows what the investigation has. The actions step counts corrective actions, the basis
 * of closure (DECISIONS 2026-10-18, F-3); `actions` is undefined while they load and 'error' when they could not be
 * loaded. `approvedOn` is the closure approval's plant day, already formatted ("18 Oct").
 */
export function progressSteps(
  rca: RcaCaseView,
  hasToolRecord: boolean,
  actions?: readonly Pick<RcaActionView, 'status'>[] | 'error',
  approvedOn?: string,
): ProgressStep[] {
  const evidence = rca.evidence.length;
  return [
    { key: 'definition', label: 'Definition', done: Boolean(rca.description && rca.teamCharter && rca.teamMemberIds.length > 0), fact: definitionFact(rca) },
    { key: 'evidence', label: 'Data collection', done: evidence > 0, fact: plural(evidence, 'evidence item', 'evidence items') },
    { key: 'analysis', label: 'Analysis', done: rca.logicTree.length > 0 || hasToolRecord || Boolean(rca.rootCause), fact: analysisFact(rca, hasToolRecord) },
    actionsStep(actions),
    { key: 'closure', label: 'Closure', done: rca.status === 'Closed', fact: closureFact(rca.status, approvedOn) },
  ];
}

/** Corrective actions: done when there is one and every action not cancelled is done. */
function actionsStep(actions: readonly Pick<RcaActionView, 'status'>[] | 'error' | undefined): ProgressStep {
  if (actions === 'error') return { key: 'actions', label: 'Actions', done: false, fact: 'The actions could not be loaded' };
  if (!actions) return { key: 'actions', label: 'Actions', done: false, fact: 'Loading the actions…' };
  const live = actions.filter((action) => action.status !== 'cancelled');
  const done = live.filter((action) => action.status === 'done').length;
  return {
    key: 'actions',
    label: 'Actions',
    done: live.length > 0 && done === live.length,
    fact: `${plural(live.length, 'action', 'actions')}, ${done} done`,
  };
}
