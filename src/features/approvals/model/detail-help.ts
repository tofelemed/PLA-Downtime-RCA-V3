import type { ApprovalChanges } from '@/api/v2/types/approvals';
import { EFFECTIVENESS_HELP, THRESHOLDS_HELP } from '@/features/rca/case/workflow/workflow-help';
import type { CardHelpContent, HelpSection, HelpTerm } from '@/features/ux-kit/card-help';

const EYEBROW = 'Approval';
const VERSION = 'Approve puts the version in use from its effective start; with Supersede, the approved version before it ends at that start. Retire means the draft is never used: its history stays, and it cannot be undone.';
const REVALUED = 'Approved periods are revalued only through a change proposal.';
const AUTHOR_RETIRES = 'The author of a draft cannot approve it, but may retire it.';
const PROPOSER = 'The person who proposed it cannot decide it.';
const PLANT_RULE = 'Approve puts the plant rule in force from its effective date. Reject keeps the rule in force and records your reason.';
/** The plant rules (D-P6-1): one decision effect and one duty for all seven. */
const PLANT_RULE_KINDS = ['month-close-policy', 'reconciliation-sla-policy', 'coverage-gate-policy', 'tolerance-policy', 'oee-policy', 'rca-policy', 'work-reminder-policy'];

/** "What your decision does" per workflow (page 42 ruling 18), worded from each workflow's own page help. */
export const DECISION_EFFECTS: Readonly<Record<string, string>> = {
  profile: VERSION,
  rate: VERSION,
  'valuation-rate': VERSION,
  'transition-standard': VERSION,
  'unit-stream': VERSION,
  'flow-route': VERSION,
  'unit-impact-rule': VERSION,
  'unit-plant-total': VERSION,
  'demand-status': `${VERSION} ${REVALUED}`,
  plan: 'Approve puts the version in force; reconciled periods it covers get a plan change proposal. Return sends it back to its author with your reason.',
  'valuation-policy': `Approve puts the policy in force from its effective date. ${REVALUED}`,
  'source-authority': 'Approve puts the source priority in force for its unit from its effective date. Reject keeps the priority in force and records your reason.',
  'loss-accounting': 'Approve puts the loss accounting settings in force from their effective date. Reject keeps the settings in force and records your reason.',
  'unit-cadence': 'Approve puts the unit’s shift or production-day periods in force from the requested date. Reject keeps the cadence in force and records your reason.',
  ...Object.fromEntries(PLANT_RULE_KINDS.map((kind) => [kind, PLANT_RULE])),
  'source-status': 'Approve puts the status rules in force from their effective date.',
  adjustment: 'Approve adds the adjustment to the period’s actuals. Reject leaves the actuals as they are and records your reason.',
  disposition: 'Approve applies the disposition to the lot’s quantity in the period’s actuals. Reject leaves it out and records your reason.',
  'uncertainty-budget': 'Approve puts the budget in force for its unit and boundary, in place of the one before it. Reject keeps the approved budget and records your reason.',
  rule: 'Approve & activate makes this draft the rule’s active version. Retire stops the rule for good.',
  'period-review': 'Approve fixes the revision, which never changes again. Reject returns it to its preparer with your reason and the failed lines.',
  'finance-posting': 'The posting date and treatment are final once saved.',
  'change-proposal': 'Accept opens a new draft revision of the period. Dismiss keeps the approved figures.',
  'rca-closure': 'Approving the closure closes the investigation. Rejecting it sends the investigation back to monitoring with your reason.',
  'month-materiality': 'Recording the materiality review lets finance sign off the month.',
  'month-finance': 'Finance sign-off lets the month be locked.',
  'month-lock': 'Locking freezes the month’s periods; a locked month changes only by reopening it.',
  'stop-merge': 'Merge folds the duplicate into the kept stop. Keep both leaves both stops.',
};

/** Separation of duties per workflow (page 42 ruling 14); month lock has no requester rule. */
const DUTIES: Readonly<Record<string, string>> = {
  plan: 'The author of the version cannot approve or return it.',
  'valuation-policy': PROPOSER,
  'source-authority': PROPOSER,
  'loss-accounting': PROPOSER,
  'unit-cadence': PROPOSER,
  ...Object.fromEntries(PLANT_RULE_KINDS.map((kind) => [kind, PROPOSER])),
  'source-status': AUTHOR_RETIRES,
  adjustment: PROPOSER,
  disposition: PROPOSER,
  'uncertainty-budget': PROPOSER,
  rule: 'The author of the draft cannot activate it.',
  'period-review': 'The person who submitted the revision cannot approve or reject it; line authors and the period’s reviser are checked too.',
  'finance-posting': 'The person who proposed the correction behind the restatement cannot post it.',
  'change-proposal': 'The person who proposed the correction cannot accept or dismiss it.',
  'rca-closure': 'Whoever requested the closure or took part in the investigation cannot approve it.',
  'month-materiality': 'The person who closed the quantities cannot review materiality.',
  'month-finance': 'The person who closed the quantities or reviewed materiality cannot sign off finance.',
  'month-lock': 'Locking the month has no requester rule.',
  'stop-merge': 'A suggested duplicate has no requester: anyone who records events may decide it.',
};
const SUPERADMIN = 'A SuperAdmin may decide its own requests; the record then shows “Self-approved (SuperAdmin)” or “Self-decided (SuperAdmin)”.';

/** What a workflow's own form adds to the decision help, so the card keeps one help (UI review 42.8, D10). */
const FORM_SECTIONS: Readonly<Record<string, readonly HelpSection[]>> = {
  'rca-closure': [
    { heading: 'Effectiveness', text: EFFECTIVENESS_HELP },
    { heading: 'Thresholds', text: THRESHOLDS_HELP },
    { heading: 'Reason', text: 'Required to reject the closure: say why, in a sentence.' },
  ],
};

/** The card help "About your decision": who decides, separation of duties, what the decision does, after deciding. */
export function decisionHelp(kind: string): CardHelpContent {
  const duties = DUTIES[kind] ?? AUTHOR_RETIRES;
  return {
    eyebrow: EYEBROW,
    title: 'About your decision',
    sections: [
      { heading: 'Who decides', text: 'The approval roles named on the card, at the record’s unit (both units for a plant flow route).' },
      { heading: 'Separation of duties', text: kind === 'month-lock' || kind === 'stop-merge' ? duties : `${duties} ${SUPERADMIN}` },
      { heading: 'What your decision does', text: DECISION_EFFECTS[kind] ?? 'The decision is recorded on the record’s own page.' },
      ...(FORM_SECTIONS[kind] ?? []),
      { heading: 'After deciding', text: 'The record leaves the list for everyone. Every rule is checked again when you decide; a record that changed since you opened it must be refreshed first.' },
    ],
  };
}

/** The version a request is read against, per workflow family (page 42 ruling 14). */
const PREDECESSORS: readonly HelpTerm[] = [
  { term: 'Master data and finance versions', text: 'The approved version of the same item in force at the draft’s start.' },
  { term: 'Plans', text: 'The version the draft supersedes, else the approved one.' },
  { term: 'Policies', text: 'The one it is based on, else the approved one.' },
  { term: 'Quality dispositions', text: 'The one it supersedes.' },
  { term: 'Uncertainty budgets', text: 'The approved budget of the unit and boundary.' },
  { term: 'Rules', text: 'The active version.' },
  { term: 'Period reviews and restatements', text: 'The approved revision before it.' },
  { term: 'Change proposals', text: 'The approved figures against the new inputs.' },
  { term: 'Duplicate stops', text: 'The two stops side by side.' },
];

/** A record without a version before it: pending, all of it needs approval; decided, it was the first version (fix round 9). */
const fullText = (decided: boolean) =>
  decided
    ? 'Every field of the record as it was decided: the first version, with no version before it.'
    : 'Every field of the request. It has no approved version before it, so all of it needs your approval.';

/** What the table shows: an RCA closure is a request on an existing investigation, never a new record (UI review 42.7). */
function showsText(mode: ApprovalChanges['mode'] | undefined, kind: string | undefined, decided: boolean): string {
  if (kind === 'rca-closure') return 'The investigation as it asks for closure, with the effectiveness verdict and the residual risk frozen when closure was requested. Its title is the page’s; who asked and when are on the decision card; its state is in the band.';
  return mode === 'full' ? fullText(decided) : 'Each field of the request against the version it replaces.';
}

/**
 * The card help "About what changes": what the table shows, against which version, and how values read. `decided`
 * (opt-in): the record is no longer pending, so nothing of it needs approval.
 */
export function changesHelp(mode: ApprovalChanges['mode'] | undefined, kind?: string, decided = false): CardHelpContent {
  const shows = showsText(mode, kind, decided);
  return {
    eyebrow: EYEBROW,
    title: 'About what changes',
    sections: [
      { heading: 'What it shows', text: shows },
      { heading: 'The version it replaces', terms: PREDECESSORS },
      { heading: 'Changed', text: '“Changed” marks a field whose value differs. “Show unchanged fields” lists the others.' },
      { heading: 'Values', text: 'Money in US dollars. Quantities in the plant’s digits, more where a change is finer. Times in the plant’s short form. A field without a value reads “Not set”.' },
    ],
  };
}
