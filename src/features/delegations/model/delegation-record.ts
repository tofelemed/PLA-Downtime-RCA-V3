import type { RoleDelegationView } from '@/api/v2/types/role-delegations';

type RecordFacts = Pick<RoleDelegationView, 'createdBy' | 'createdAt' | 'revokedAt' | 'revokedBy' | 'revokeReason'>;

/**
 * Who recorded a delegation and, once revoked, who revoked it, when and why (page 61 Ask 61.1): "Recorded by Jonas
 * Weber · 11 Nov 09:12", "Revoked by Reza · 13 Nov 10:42: Back early". People by name, dates in the short plant form.
 */
export function recordLines(d: RecordFacts, nameOf: (id: string) => string, shortDateTime: (iso: string) => string): string[] {
  const recorded = d.createdBy ? `Recorded by ${nameOf(d.createdBy)} · ${shortDateTime(d.createdAt)}` : `Recorded ${shortDateTime(d.createdAt)}`;
  if (!d.revokedAt) return [recorded];
  const who = d.revokedBy ? `Revoked by ${nameOf(d.revokedBy)}` : 'Revoked';
  return [recorded, `${who} · ${shortDateTime(d.revokedAt)}${d.revokeReason ? `: ${d.revokeReason}` : ''}`];
}
