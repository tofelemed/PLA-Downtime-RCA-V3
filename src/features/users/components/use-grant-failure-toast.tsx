import { useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';
import { grantFailureText, type PlantRoleGrantFailure } from '../model/grant-plant-roles';

/**
 * One red toast naming every plant role the server refused after the user was created ("User created; role X could not
 * be granted: …"); nothing when all were granted. The user exists either way: the page opens it so Access can retry.
 */
export function useGrantFailureToast() {
  const { toast } = useToast();
  return useCallback(
    (failures: readonly PlantRoleGrantFailure[]) => {
      if (failures.length === 0) return;
      toast({
        variant: 'destructive',
        title: failures.length === 1 ? 'A plant role was not granted' : 'Some plant roles were not granted',
        description: (
          <ul className="space-y-1">
            {failures.map((failure) => (
              <li key={failure.role}>{grantFailureText(failure)}</li>
            ))}
          </ul>
        ),
      });
    },
    [toast],
  );
}
