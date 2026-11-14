import { useState } from 'react';
import type { JobAction } from '@/api/v2/types/integrations';

export interface SubscriptionActionsState {
  action: JobAction | null;
  setAction: (action: JobAction | null) => void;
  trail: boolean;
  setTrail: (open: boolean) => void;
}

/** The command and audit-trail state the card head and its body share. */
export function useSubscriptionActions(): SubscriptionActionsState {
  const [action, setAction] = useState<JobAction | null>(null);
  const [trail, setTrail] = useState(false);
  return { action, setAction, trail, setTrail };
}
