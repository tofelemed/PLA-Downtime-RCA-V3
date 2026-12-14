import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_CONSEQUENCE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { methodName } from '../../model/gate-messages';

const orList = (names: readonly string[]) => (names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`);

/** The depth the server requires of the class (D-T4, versioned): one method of each group, charter, coded cause, independence. */
function depthSection(rules: RcaCaseReadinessView['rules']): HelpSection {
  const depth = rules.investigationDepth;
  if (!rules.consequenceClass || !depth) return { heading: 'Depth', text: 'Set by the consequence class; classify it first.' };
  const lines = [
    ...depth.methodGroups.map((group) => `A ${orList(group.map(methodName))} with content`),
    ...(depth.teamCharter ? ['A team charter'] : []),
    ...(depth.codedCauses ? ['A root cause with a cause code'] : []),
    ...(depth.independentClosure ? ['Closure approved by an independent manager approver'] : []),
  ];
  return { heading: `Depth for ${labelOf(RCA_CONSEQUENCE_LABELS, rules.consequenceClass).toLowerCase()} (rules ${depth.version})`, lines };
}

/**
 * The Next step "?" (owner P03 §6): only the hard rules the server sends with its readiness — the depth its consequence
 * class needs, the root causes the gate refuses on their own, the 5-Why guideline. No documentation.
 */
export function nextStepHelp(readiness: RcaCaseReadinessView): CardHelpContent {
  const refused = readiness.rules.fiveWhyUnsupportedRootCauses ?? [];
  const sections: HelpSection[] = [depthSection(readiness.rules)];
  if (refused.length > 0) sections.push({ heading: 'Refused as a root cause on its own', text: refused.map((phrase) => `“${phrase}”`).join(', ') });
  sections.push({ heading: '5-Why', text: `${readiness.rules.fiveWhyGuidelineLevels} levels as a guideline.` });
  return { title: 'Next step rules', sections };
}
