import type { ReactNode } from 'react';
import { StatusIcon } from '@/lib/icons';
import { V2ApiError } from '@/api/v2/errors';
import { useSites } from '@/api/v2/queries/reference-data';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/features/ux-kit/controls/button';
import { useAuth } from '@/contexts/AuthContext';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { isTenantRefusal } from './tenant-refusal';

/**
 * Central check of the selected plant: the sites query (`useSites`, read by the shell for the plant
 * timezone on every screen with the acting `X-Tenant-Id`) answers 403 TENANT_NOT_ALLOWED when the user may
 * not act there, e.g. a stored selection the server no longer accepts. Instead of a screen whose reads all
 * fail and an empty menu, the user gets a clear refusal and a way back to the home plant.
 */
export function PlantAccessGuard({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { selection, setSelection } = usePlantSelection();
  const sites = useSites();
  const refused = selection?.tenant ?? null;
  if (!refused || !isTenantRefusal(sites.error)) return <>{children}</>;

  const home = session?.tenant ?? null;
  const correlationId = sites.error instanceof V2ApiError ? sites.error.correlationId : null;
  const switchToHome = () =>
    setSelection(home ? { organization: session?.organization ?? undefined, tenant: home } : null);

  return (
    <Alert data-state="no-permission" data-testid="plant-access-refused" className="max-w-2xl">
      <StatusIcon.locked className="h-4 w-4" />
      <AlertTitle>You do not have access to this plant</AlertTitle>
      <AlertDescription>
        <p>
          The server refused {refused.name}: it is outside your organization or your scope grants. Switch
          back to a plant you are a member of to continue.
        </p>
        {correlationId && <p className="mt-1 text-xs">Reference: {correlationId}</p>}
        <Button variant="outline" size="sm" className="mt-3" onClick={switchToHome}>
          Switch to my plant{home ? ` (${home.name})` : ''}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
