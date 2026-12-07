import type { PlantPolicyKind } from '@/api/v2/types/plant-policies';
import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Plant settings';

const WHAT: Readonly<Record<PlantPolicyKind, string>> = {
  month_close: 'By which working day after month end the quantities are closed and finance signs off, and what must be true before the close.',
  reconciliation_sla: 'How many hours after a production day ends its accounting is due for submission and approval, and who is told when it is late.',
  coverage_gate: 'How much of a period the accepted measurement must cover, and how the uncovered part is estimated.',
  reconciliation_tolerance:
    'How far an approved period may leave loss unexplained, how much stopped time must be coded before a shift is submitted or a day certified, and when a bridge line needs a second reviewer. A percent tolerance is a percent of the plan target (0.5 = 0.5 %).',
  oee_policy: 'Whether planned stops inside the schedule reduce availability, which OEE component a rate derate counts against, and how overlapping stops share time. Micro-stops, stop events and transition allowance are set on the Stop policy page.',
  rca_policy: 'Which stops open or recommend a root cause investigation. They are changed on the RCA triggers page.',
  work_reminders:
    'When people are reminded of their work and of stops: how many days before its due date an RCA action or task is due soon and how long it may stay overdue before the case lead or assigner is told, after how many hours an uncoded stop is reminded and escalated, and after how many hours an open stop counts as a long stop and is escalated.',
};

const WHO: Readonly<Record<PlantPolicyKind, string>> = {
  month_close: 'A production accountant or the plant manager drafts a version; another of them approves it.',
  reconciliation_sla: 'A production accountant or the plant manager drafts a version; another of them approves it.',
  coverage_gate: 'A production accountant or the plant manager drafts a version; another of them approves it.',
  reconciliation_tolerance: 'A production accountant or the plant manager drafts a version; another of them approves it.',
  oee_policy: 'The plant manager drafts a version; another plant manager approves it.',
  rca_policy: 'The plant manager drafts a version; another plant manager approves it.',
  work_reminders: 'The plant administrator or the plant manager drafts a version; a plant manager who did not draft it approves it.',
};

/** The one help of a plant-rule card: what the rule decides, who changes it, when a version applies. */
export function policyHelp(kind: PlantPolicyKind): CardHelpContent {
  return {
    eyebrow: EYEBROW,
    sections: [
      { heading: 'What it decides', text: WHAT[kind] },
      { heading: 'Who changes it', text: `${WHO[kind]} The author never approves their own draft; a super administrator’s own decision is flagged.` },
      {
        heading: 'Versions',
        text: 'A new version comes into force when it is approved. “Built-in default” marks a version nobody signed off (the starting rule or one set by a migration). A draft prepared from a version that is no longer in force is out of date: reject it and draft again.',
      },
    ],
  };
}
