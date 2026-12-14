import { useLinkTargetToRca } from '@/api/v2/queries/rca-commands';

/**
 * After a case is created or chosen from `/rca/new?lossLineId=`: links the loss line (its evidence package carries the
 * approved impact). The caller shows the outcome: a refused link keeps the case and says why, so the failure is never
 * silent (owner P03 D10: the outcome screen carries the refusal).
 */
export function useLossLineLink(lossLineId: string | null | undefined) {
  const link = useLinkTargetToRca();
  /** resolves to the loss line's refusal, or null when it was linked (or there was none to link) */
  const finish = async (caseId: string): Promise<unknown> => {
    if (!lossLineId) return null;
    const body = { linkType: 'loss_line' as const, targetId: lossLineId, reason: 'Started from the loss line' };
    return link.submit({ rcaId: caseId, body }).then(
      () => null,
      (error: unknown) => error ?? new Error('The loss line was not linked'),
    );
  };
  return { finish, isPending: link.isPending };
}
