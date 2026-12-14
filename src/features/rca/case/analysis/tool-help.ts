import type { FmeaRecord } from '@/api/v2/types/rca-analyses';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import type { AnalysisTool, AnalysisToolSlug } from '../../model/analysis-tools';
import { rulesText } from './tools/fmea/fmea-model';

/** What a method's help reads from the RCA policy and the saved record (the rules are never constants here). */
export interface ToolHelpFacts {
  /** 5-Why: the policy's depth guideline in levels */
  guideline?: number | null;
  /** 5-Why: the root-cause phrases the policy refuses */
  unsupported?: readonly string[];
  /** FMEA: the saved record's scoring rules */
  fmea?: Pick<FmeaRecord, 'method' | 'rpnThreshold' | 'severityReview'> | null;
}

/** "operator error" or "human error"; with more phrases the last one joined by "or". */
function quoted(phrases: readonly string[]): string {
  const words = phrases.map((phrase) => `"${phrase}"`);
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
}

function fiveWhyRules({ guideline, unsupported = [] }: ToolHelpFacts): HelpSection[] {
  const refused = unsupported.length ? quoted(unsupported) : '"operator error"';
  return [
    { heading: 'Refused root causes', text: `A bare ${refused} is not accepted as the root cause.` },
    ...(guideline ? [{ heading: 'Depth', text: `${guideline} levels is the RCA policy's guideline, not a gate.` }] : []),
  ];
}

/**
 * P03 §6: a method's "?" keeps only a formula or a hard rule — the 5-Why's refused root causes and depth guideline (RCA
 * policy), the FMEA scoring, the fault tree's top-event probability. Every other method has no "?".
 */
const RULES: Readonly<Partial<Record<AnalysisToolSlug, (facts: ToolHelpFacts) => HelpSection[]>>> = {
  'five-why': fiveWhyRules,
  fmea: ({ fmea }) => [{ heading: 'Scoring', text: rulesText(fmea ?? null) }],
  'fault-tree': () => [{ heading: 'Top event probability', text: 'Computed from the saved tree with independent basic events (each probability between 0 and 1); minimal cut sets are not computed.' }],
};

const TITLE_NAME: Readonly<Partial<Record<AnalysisToolSlug, string>>> = { 'five-why': '5-Why', fmea: 'FMEA' };

/** The method's rules help, or undefined for a method without a formula or hard rule. */
export function toolHelp(tool: AnalysisTool, facts: ToolHelpFacts = {}): CardHelpContent | undefined {
  const rules = RULES[tool.slug];
  if (!rules) return undefined;
  const name = TITLE_NAME[tool.slug] ?? tool.name.toLowerCase();
  return { title: `Rules of the ${name}`, sections: rules(facts) };
}
