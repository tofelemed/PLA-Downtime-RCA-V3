import { useCallback } from 'react';
import { isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { SELF_APPROVED_LINE } from '@/features/ux-kit/self-decision-kind';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';

export interface VersionDetailFacts {
  effectiveFrom: string;
  /** the person's name, or the service's words ("System (migration)"); null when nobody approved it */
  approver: string | null;
  approvedAt: string | null;
  selfDecided: boolean;
}

/**
 * The hover lines of a rule's version badge in short plant dates: "In force since 8 Dec 16:48" ("In force from the
 * start" for the seeded default), "Approved by Maryam · 8 Dec 16:48", then the self-approval line when it applies.
 */
export function useVersionDetails(): (facts: VersionDetailFacts) => string[] {
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  return useCallback(
    ({ effectiveFrom, approver, approvedAt, selfDecided }: VersionDetailFacts) => {
      const since = isBuiltInDefaultStart(effectiveFrom) ? 'In force from the start' : `In force since ${shortDateTime(effectiveFrom)}`;
      const approved = approver ? `Approved by ${approver}${approvedAt ? ` · ${shortDateTime(approvedAt)}` : ''}` : null;
      return [since, approved, selfDecided ? SELF_APPROVED_LINE : null].filter((line): line is string => line !== null);
    },
    [shortDateTime],
  );
}
