import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import type { AnalysisToolSlug, ToolStatus } from '../../model/analysis-tools';

/**
 * The server's analysis method of each tool page (`src/domain/rca/rca-policy-rules.ts` ANALYSIS_METHODS): the event
 * diagram and the event timeline are one method, `timeline` (its content is the diagram's events).
 */
const METHOD_OF: Readonly<Record<AnalysisToolSlug, string>> = {
  'five-why': 'five_why',
  fishbone: 'fishbone',
  fmea: 'fmea',
  'fault-tree': 'fault_tree',
  barrier: 'barrier',
  change: 'change',
  'logic-tree': 'logic_tree',
  'event-diagram': 'timeline',
  timeline: 'timeline',
};

const METHOD_WORDS: Readonly<Record<string, string>> = {
  five_why: '5-Why',
  fishbone: 'Fishbone',
  fmea: 'FMEA',
  fault_tree: 'Fault tree',
  barrier: 'Barrier analysis',
  change: 'Change analysis',
  logic_tree: 'Logic tree',
  timeline: 'Event timeline',
};

export interface MethodRequirement {
  /** the number of methods any one of which meets the requirement (1 = this method itself) */
  of: number;
  /** "5-Why, Fishbone, Logic tree, Fault tree" */
  members: string;
  /** a method of the group has content (the server's count) */
  met: boolean;
}

type Readiness = Pick<RcaCaseReadinessView, 'rules' | 'methodsWithContent'> | undefined;

/** Every method group the server requires of the case's class: the D-T4 depth and the plant policy tier. */
function requiredGroups(readiness: Readiness): string[][] {
  const depth = readiness?.rules.investigationDepth?.methodGroups ?? [];
  const policy = readiness?.rules.methodGroups ?? [];
  return [...depth, ...policy];
}

/**
 * Whether the server requires this method (P03 §8 item 23): the smallest required group holding it, its members and
 * whether the group is met. Null when no group of the class names it, or while the class or the readiness is unknown.
 */
export function methodRequirement(slug: AnalysisToolSlug, readiness: Readiness): MethodRequirement | null {
  const method = METHOD_OF[slug];
  const groups = requiredGroups(readiness).filter((group) => group.includes(method));
  if (groups.length === 0) return null;
  const group = groups.reduce((smallest, next) => (next.length < smallest.length ? next : smallest));
  const withContent = new Set(readiness?.methodsWithContent ?? []);
  return { of: group.length, members: group.map((m) => METHOD_WORDS[m] ?? m).join(', '), met: group.some((m) => withContent.has(m)) };
}

export type MethodState = 'done' | 'in_progress' | 'not_started';

export const METHOD_STATE_WORDS: Readonly<Record<MethodState, string>> = {
  done: 'Done',
  in_progress: 'In progress',
  not_started: 'Not started',
};

/**
 * A method's state: "Done" when the server counts it as having content (what the investigation gate reads), "In
 * progress" when something is saved the server does not count yet, "Not started" otherwise.
 */
export function methodState(slug: AnalysisToolSlug, readiness: Readiness, saved: ToolStatus): MethodState {
  if ((readiness?.methodsWithContent ?? []).includes(METHOD_OF[slug])) return 'done';
  return saved.kind === 'started' ? 'in_progress' : 'not_started';
}
