import type { Capabilities } from '@/features/auth/capabilities';
import { SENT_FOR_APPROVAL } from '@/features/plant-policies/sent-for-approval';
import { nextSetupLink, type SaveResult } from '@/features/ux-kit/save-result';
import { sectionNameOf } from '../../components/master-data-sections';

export const STOP_POLICY_PATH = '/master-data/stop-policy';

/** A recorded policy version as every oee_policy view returns it: a draft until a second person approves it (C02). */
export interface RecordedPolicyVersion {
  version: number;
  effectiveFrom: string;
  /** the commissioning backdate it asks for (absent on views without one) */
  requestedEffectiveFrom?: string | null;
}

export interface PolicySaveResultInput {
  /** "Stop detection", "Micro-stop settings", "Grade-change allowance" */
  what: string;
  saved: RecordedPolicyVersion;
  /** the scope chosen on the page; '' = the plant */
  unitId: string;
  /** plant clock text of a backdate */
  dateTime: (iso: string) => string;
  capabilities?: Capabilities;
}

const pageOf = (unitId: string) => (unitId ? `${STOP_POLICY_PATH}?unitId=${encodeURIComponent(unitId)}` : STOP_POLICY_PATH);

/**
 * The result dialog of a new policy version (DECISIONS 2026-10-22 "Save feedback", C02): "Sent for approval — …",
 * which version, where it applies and from a backdate if asked, Back to Stop and plan policy · Next: <setup page>.
 */
export function policySaveResult({ what, saved, unitId, dateTime, capabilities }: PolicySaveResultInput): SaveResult {
  const scope = unitId ? 'applies to the chosen unit' : 'applies plant-wide';
  const from = saved.requestedEffectiveFrom ? ` from ${dateTime(saved.requestedEffectiveFrom)}` : '';
  return {
    title: SENT_FOR_APPROVAL,
    message: `${what} version ${saved.version} ${scope}${from} once a second person approves it. Periods already calculated keep the version they used.`,
    listPath: pageOf(unitId),
    listLabel: sectionNameOf(STOP_POLICY_PATH),
    next: nextSetupLink(STOP_POLICY_PATH, { unitId: unitId || undefined, capabilities }),
  };
}
