import { useMemo } from 'react';
import type { ProductionEventView } from '@/api/v2/types/events';
import { actorText } from '@/features/ux-kit/labels/actor-labels';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { usePlantFormat } from '../hooks/use-plant-format';

type Verification = NonNullable<ProductionEventView['verification']>;

function useVerifier(verification: ProductionEventView['verification'], who: 'verifiedBy' | 'validatedBy') {
  const id = verification?.[who] ?? null;
  const ids = useMemo(() => [id], [id]);
  const users = useUserNames(ids);
  return actorText({ id }, users.nameOf);
}

/**
 * Page 31 Ask 3 (ruling 25): a verified stop's Reason section carries a "!" after its label saying who verified it and
 * that a change clears it (owner 13 Dec 2026: a glyph with a one-line hover, not a text row); nothing when not verified.
 */
export function CodingVerifiedLine({ event }: { event: ProductionEventView | null }) {
  const { shortDateTime } = usePlantFormat();
  const verification: Verification | undefined = event?.verification;
  const name = useVerifier(verification, 'verifiedBy');
  if (!verification?.verifiedAt) return null;
  const text = `Coding verified by ${name}, ${shortDateTime(verification.verifiedAt)} · changing the coding, class, impact, origin or times clears the verification`;
  return <WarnGlyph text={text} testId="coding-verified-line" />;
}

/** A validated stop's Failure detail section: the "!" saying who validated it and that a change clears it. */
export function FailureValidatedLine({ event }: { event: ProductionEventView | null }) {
  const { shortDateTime } = usePlantFormat();
  const verification: Verification | undefined = event?.verification;
  const name = useVerifier(verification, 'validatedBy');
  if (!verification?.validatedAt) return null;
  const text = `Failure detail validated by ${name}, ${shortDateTime(verification.validatedAt)} · changing it clears the validation`;
  return <WarnGlyph text={text} testId="failure-validated-line" />;
}
