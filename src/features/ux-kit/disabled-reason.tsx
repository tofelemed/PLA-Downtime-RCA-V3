/**
 * Why a button is disabled; wire the button with `aria-describedby={reason ? id : undefined}` (H-5). Owner 13 Dec 2026: the
 * reason is the button's hover tooltip (the kit `Button` reads it), so on screen it is read by assistive technology only.
 */
export function DisabledReason({ id, reason }: { id: string; reason: string | null | undefined }) {
  if (!reason) return null;
  return (
    <p id={id} className="sr-only" data-testid="disabled-reason">
      {reason}
    </p>
  );
}
