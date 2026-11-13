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

const SAVE_RECORD: HelpSection = {
  heading: 'Saving',
  text: 'Save with the button at the foot of the card; the state beside the title says whether the changes are saved. If someone else saved this method after you opened it, "Reload latest" opens their version and keeps your text on screen to copy back.',
};

const SAVE_WITH_CASE: HelpSection = { heading: 'Saving', text: 'Each change is saved with the investigation as you make it.' };

/** "operator error" or "human error"; with more phrases the last one joined by "or". */
function quoted(phrases: readonly string[]): string {
  const words = phrases.map((phrase) => `"${phrase}"`);
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
}

function fiveWhyParts({ guideline, unsupported = [] }: ToolHelpFacts): HelpSection[] {
  const depth = 'Stop when the evidence supports the chain to a system cause you can act on; do not invent answers.';
  const refused = unsupported.length ? quoted(unsupported) : '"operator error"';
  return [
    { heading: 'Depth', text: guideline ? `${depth} The RCA policy's guideline is ${guideline} levels: a prompt, never a gate.` : depth },
    { heading: 'Refused root causes', text: `A bare ${refused} is not accepted as the root cause.` },
    { heading: 'Root cause', text: '"Use the last answer" copies it into the root cause. "Also set it as the investigation\'s root cause" replaces the definition\'s root cause when you save; it starts ticked only when nothing else would be overwritten.' },
    { heading: 'Checklist', text: 'A guide for the team; the checks that allow accepting the investigation are in the Workflow card on Overview.' },
    SAVE_RECORD,
  ];
}

const PARTS: Readonly<Record<AnalysisToolSlug, (facts: ToolHelpFacts) => HelpSection[]>> = {
  'logic-tree': () => [
    { heading: 'Nodes', text: 'Each node has a name, an optional code and category, the analysis or finding and a note. Add nodes below a node to follow the chain.' },
    { heading: 'Confirmed root cause', text: 'A cause node reads "Cause (not verified)" until a person ticks "Confirmed root cause"; any other node is ticked "Verified". Only ticked nodes count as confirmed.' },
    { heading: 'Evidence', text: 'Link evidence items to a node with its Evidence button; the link is kept on the evidence item.' },
    { heading: 'Reset to template', text: "Replaces every node with a fresh copy of the investigation's template; evidence links to the old nodes no longer show." },
    SAVE_WITH_CASE,
  ],
  'event-diagram': () => [
    { heading: 'Events', text: 'What happened, its kind, when, the asset or unit and a description.' },
    { heading: 'Severity', text: "Each event's severity in words: Low, Medium, High or Critical. It classifies the event; it is not an alarm." },
    { heading: 'Connections', text: "Drag from an event's bottom handle to another event, or use Add connection. The list under the drawing names every connection." },
    { ...SAVE_RECORD, text: 'Save diagram stores the drawing with the investigation. If someone else saved it after you opened it, "Reload latest" opens their version and keeps your text on screen to copy back.' },
  ],
  timeline: () => [
    { heading: 'Entries', text: "The event diagram's events and the production events linked to the investigation, in time order; entries without a time come last." },
    { heading: 'Editing', text: 'An event added or changed here is an event of the event diagram. Linked production events come from the links and are changed on Links & outcome.' },
    { heading: 'Evidence', text: 'Each entry says how many evidence items support it; link them with its Evidence button.' },
    SAVE_WITH_CASE,
  ],
  'five-why': fiveWhyParts,
  fishbone: () => [
    { heading: 'Candidates', text: 'Fishbone causes are candidates until they are verified; record the verified ones as typed causes on Analysis.' },
    { heading: 'Primary and likelihood', text: 'Mark the major contributors as primary. Likelihood is High, Medium or Low. Be specific, e.g. "Lubrication interval too long", not "Poor maintenance".' },
    SAVE_RECORD,
  ],
  fmea: ({ fmea }) => [
    { heading: 'Ratings', text: "Severity 1–10 of each effect; the worst one counts for every cause. Occurrence and detection 1–10, detection by the cause's own control. An empty rating stays Not rated." },
    { heading: 'Scoring', text: rulesText(fmea ?? null) },
    { heading: 'Needs action', text: 'A cause that needs action carries the "Needs action" badge: a decision is pending, not an alarm.' },
    SAVE_RECORD,
  ],
  'fault-tree': () => [
    { heading: 'Probability', text: 'The top event probability is computed from the saved tree, with independent basic events. Give each basic event a probability between 0 and 1.' },
    { heading: 'Not computed', text: 'Minimal cut sets are not computed.' },
    SAVE_RECORD,
  ],
  barrier: () => [
    { heading: 'Barriers', text: 'Each barrier has its kind (prevention, detection, mitigation or recovery), its effectiveness, why it failed or was weak, and recommendations separated with ;.' },
    SAVE_RECORD,
  ],
  change: () => [
    { heading: 'Changes', text: 'Each change has its area, its impact, the date of the change and whether it relates to the incident.' },
    SAVE_RECORD,
  ],
};

const TITLE_NAME: Readonly<Partial<Record<AnalysisToolSlug, string>>> = { 'five-why': '5-Why', fmea: 'FMEA' };

/** The one help of a method's card (page 19 ruling 24): its description, completeness hints and the policy rules it uses. */
export function toolHelp(tool: AnalysisTool, facts: ToolHelpFacts = {}): CardHelpContent {
  const name = TITLE_NAME[tool.slug] ?? tool.name.toLowerCase();
  return { title: `About ${name}`, sections: [{ heading: 'What it shows', text: tool.description }, ...PARTS[tool.slug](facts)] };
}
