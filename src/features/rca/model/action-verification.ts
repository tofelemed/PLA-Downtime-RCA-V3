import type { RcaActionView } from '@/api/v2/types/rca';

/** The verification state in a column or row headed "Verification" (P03 D9): the noun is the heading. */
const SHORT_LABELS: Readonly<Record<RcaActionView['verificationStatus'], string>> = {
  not_planned: 'Not planned',
  pending: 'Window open',
  due: 'Due',
  evaluated: 'Verdict recorded',
};

export const verificationShortLabel = (status: RcaActionView['verificationStatus']): string => SHORT_LABELS[status];

/** No verdict yet: said in words (rca-sme S3), never a dash. */
export const NO_VERDICT = 'Not verified yet';

/**
 * D14 (owner 14 Dec 2026): while the verdict is "Not enough evidence yet" the realized difference has no verified basis,
 * so it reads "Not verifiable yet" and never shows a figure.
 */
export const NOT_VERIFIABLE = 'Not verifiable yet';

export const isRealizedVerifiable = (action: Pick<RcaActionView, 'verdict'>): boolean => action.verdict !== 'insufficient_evidence';
