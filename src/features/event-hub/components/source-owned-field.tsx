import type { ReactNode } from 'react';
import type { SourceOverrides } from '../hooks/use-source-overrides';
import { ownedFieldsOf } from '../model/source-ownership';

export interface SourceOwnedFieldProps {
  /** PATCH / form field names of the wrapped inputs */
  fields: readonly string[];
  overrides: SourceOverrides;
  children: ReactNode;
}

/**
 * E-5: inputs of fields the source owns stay locked until their section's Override unlocks them; the server records the
 * change as an override of the source value. Fields the source does not own render unchanged.
 */
export function SourceOwnedField({ fields, overrides, children }: SourceOwnedFieldProps) {
  const owned = ownedFieldsOf(overrides, fields);
  if (owned.length === 0) return <>{children}</>;
  const unlocked = overrides.isUnlocked(owned);
  return (
    <div className="contents" data-testid={`source-owned-${owned[0]}`} data-unlocked={unlocked}>
      <fieldset disabled={!unlocked} className="contents">
        {children}
      </fieldset>
    </div>
  );
}
