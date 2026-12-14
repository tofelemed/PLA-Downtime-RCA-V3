import type { RcaLinkView } from '@/api/v2/types/rca';
import { TRIGGER_LABELS } from '../model/trigger-detail';

/**
 * A trigger link's reason as the server stores it, the firing's key (`src/domain/rca/rca-triggers.ts`):
 * `policy:<policy id>@<version>:<trigger kind>:<occurrence>` or `rule:<rule id>@<version>:<occurrence>`.
 */
const POLICY_KEY = /^policy:[^@\s]+@(\d+):([a-z_]+):/;
const RULE_KEY = /^rule:[^@\s]+@(\d+):/;

/**
 * Why a record is linked, in words (P03 D13): a trigger's key reads "Long unplanned stop · policy v2" or
 * "RCA trigger rule · v3"; a person's note reads as written; nothing written reads "—".
 */
export function linkReasonText(reason: string | null | undefined): string {
  const text = reason?.trim() ?? '';
  if (!text) return '—';
  const policy = POLICY_KEY.exec(text);
  if (policy) return `${TRIGGER_LABELS[policy[2]] ?? TRIGGER_LABELS.rule} · policy v${policy[1]}`;
  const rule = RULE_KEY.exec(text);
  if (rule) return `${TRIGGER_LABELS.rule} · v${rule[1]}`;
  return text;
}

const SOURCE_WORDS: Readonly<Record<string, string>> = {
  user: 'A person',
  recommendation: 'A recommendation',
  trigger: 'RCA trigger',
};

/** Who linked the record ("A person", "RCA trigger"); an unknown source reads as sent. */
export const linkSourceText = (source: RcaLinkView['source'] | string): string => SOURCE_WORDS[source] ?? source;

/**
 * The gateway's stored event text in the plant's words (P03 D13): "Production loss declared by the plant (gateway)"
 * reads "Production loss declared by OT".
 */
export const plantWords = (text: string): string => text.replace(/\bthe plant \(gateway\)/gi, 'OT').replace(/\(gateway\)/gi, '(OT)');
