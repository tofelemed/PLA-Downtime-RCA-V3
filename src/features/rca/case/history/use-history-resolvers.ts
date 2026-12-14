import { useMemo } from 'react';
import { useRcaLinks } from '@/api/v2/queries/rca-cases';
import { useUnitNames, useUserNames } from '@/features/ux-kit/labels';
import { linkTargetText } from '../../model/case-trace';
import type { HistoryResolvers } from '../../model/history-entry';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { useTraceFormat } from '../use-trace-format';
import { useCauseCodeNames } from './use-cause-code-names';

/**
 * Names for the ids and dates of the case's History (page and export): people, units, plant days, recommendations,
 * cause-code names (the cause library is read only when `enabled`) and linked records (owner P03 D13).
 */
export function useHistoryResolvers(enabled = true): HistoryResolvers {
  const { rca } = useCaseWorkspace();
  const users = useUserNames();
  const units = useUnitNames();
  const { shortDay } = useRcaFormat();
  const causeCode = useCauseCodeNames(enabled);
  const links = useRcaLinks(enabled ? rca.id : null);
  const format = useTraceFormat();
  return useMemo(
    () => ({
      user: users.nameOf,
      unit: units.nameOf,
      day: shortDay,
      recommendation: (id: string) => rca.recommendations.find((row) => row.id === id)?.title ?? null,
      causeCode,
      link: (linkType: string, targetId: string) => {
        const link = links.data?.find((row) => row.linkType === linkType && row.targetId === targetId);
        return link ? linkTargetText(link, format) : null;
      },
    }),
    [users, units, shortDay, rca.recommendations, causeCode, links.data, format],
  );
}
