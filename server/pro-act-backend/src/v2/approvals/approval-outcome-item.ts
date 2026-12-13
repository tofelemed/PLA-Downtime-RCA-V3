import { RequestContext } from '../../common/context/request-context';
import { ApprovalDefinition } from './approval-catalog';
import { InboxRow, toApprovalItem } from './approval-inbox-query';
import { ApprovalItemView, ApprovalOutcomeView } from './approval-inbox-v2.dto';

const textOrNull = (value: string | null | undefined): string | null =>
  value && value.trim() ? value.trim() : null;

/** The decision of a decided row, as recorded: decider, time, reason (blank → none) and the self-decision flag. */
export function outcomeOf(row: InboxRow): ApprovalOutcomeView {
  // every decided predicate has its decision word; a row without one is a catalogue error, never a guessed word
  if (!row.outcomeDecision)
    throw new Error(`Decided ${row.id} has no recorded decision`);
  return {
    decision: row.outcomeDecision,
    decidedBy: row.outcomeBy ?? null,
    decidedByName: row.outcomeByName ?? null,
    decidedAt: row.outcomeAt ?? null,
    reason: textOrNull(row.outcomeReason),
    selfDecided: row.outcomeSelf === true,
  };
}

/**
 * A record that is no longer pending, read for its approval page (page 42 Ask 42.1, owner D22): the inbox row's facts,
 * no decision open to anyone, and its outcome. The caller's role and scope were applied by the same query as the list.
 */
export function toDecidedItem(
  context: RequestContext,
  definition: ApprovalDefinition,
  row: InboxRow,
): ApprovalItemView {
  return {
    ...toApprovalItem(context, definition, row),
    actions: [],
    canDecide: false,
    decisionBlockedReason: null,
    waitsFor: null,
    outcome: outcomeOf(row),
  };
}
