import { useMemo } from 'react';
import type { ProductionEventView } from '@/api/v2/types/events';
import { actorText } from '@/features/ux-kit/labels/actor-labels';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { usePlantFormat } from '../hooks/use-plant-format';

type Verification = NonNullable<ProductionEventView['verification']>;

function useVerifier(verification: ProductionEventView['verification'], who: 'verifiedBy' | 'validatedBy') {
  const id = verification?.[who] ?? null;
  const ids = useMemo(() => [id], [id]);
  const users = useUserNames(ids);
  return actorText({ id }, users.nameOf);
}

const LINE = 'text-sm text-muted-foreground sm:col-span-2';

/**
 * Page 31 Ask 3 (ruling 25): a verified stop's Coding part ends with who verified it and that a change clears it;
 * nothing on a stop that is not verified.
 */
export function CodingVerifiedLine({ event }: { event: ProductionEventView | null }) {
  const { shortDateTime } = usePlantFormat();
  const verification: Verification | undefined = event?.verification;
  const name = useVerifier(verification, 'verifiedBy');
  if (!verification?.verifiedAt) return null;
  return (
    <p className={LINE} data-testid="coding-verified-line">
      Coding verified by {name}, {shortDateTime(verification.verifiedAt)} · changing the coding, class, impact, origin or times clears the verification
    </p>
  );
}

/** A validated stop's Failure detail part ends with who validated it and that a change clears it. */
export function FailureValidatedLine({ event }: { event: ProductionEventView | null }) {
  const { shortDateTime } = usePlantFormat();
  const verification: Verification | undefined = event?.verification;
  const name = useVerifier(verification, 'validatedBy');
  if (!verification?.validatedAt) return null;
  return (
    <p className={LINE} data-testid="failure-validated-line">
      Failure detail validated by {name}, {shortDateTime(verification.validatedAt)} · changing it clears the validation
    </p>
  );
}
