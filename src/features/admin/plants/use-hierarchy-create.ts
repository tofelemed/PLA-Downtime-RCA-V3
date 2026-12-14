import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { V2ApiError } from '@/api/v2/errors';
import { useCreateOrganization, useCreatePlant } from '@/api/v2/queries/administration-config';
import type { CreateOrganizationInput, CreatePlantInput, OrganizationView, PlantView } from '@/api/v2/types/administration';
import { fieldErrorsOf } from '@/features/master-data/model/field-errors';
import type { HierarchyFieldErrors } from './hierarchy-fields';

/** A plant just created, with its organization, offered as the new header selection. */
export interface CreatedPlant {
  plant: PlantView;
  organization?: OrganizationView;
}

/** What the create form saved: its success screen is built from it. */
export type CreatedRecord = ({ kind: 'plant' } & CreatedPlant) | { kind: 'organization'; organization: OrganizationView };

/** Every cached plant directory (header selector, hierarchy tree, plant fields), whatever the user. */
const DIRECTORY_KEY = ['v2', 'directory'] as const;
const CODE_TAKEN = 'This code is already used. Codes must be unique — choose another code.';

/** The refused fields of a create, for the inputs (a taken code is a 409 without field list). */
export function hierarchyFieldErrorsOf(error: unknown): HierarchyFieldErrors {
  const fields: HierarchyFieldErrors = fieldErrorsOf(error);
  if (error instanceof V2ApiError && error.code === 'CODE_EXISTS') fields.code = CODE_TAKEN;
  return fields;
}

/**
 * Creates an organization or a plant (the same calls as before). The plant directory reloads after either, so the
 * header lists the new record at once. The result is `created` (the form's success screen) or `failure` (its failure
 * screen); the promise rejects on a refusal so the form can mark the fields (`hierarchyFieldErrorsOf`).
 */
export function useHierarchyCreate(organizations: readonly OrganizationView[]) {
  const createOrg = useCreateOrganization();
  const createPlant = useCreatePlant();
  const queryClient = useQueryClient();
  const [created, setCreated] = useState<CreatedRecord | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const saved = async <T>(work: () => Promise<T>) => {
    setFailure(null);
    try {
      const view = await work();
      await queryClient.invalidateQueries({ queryKey: DIRECTORY_KEY });
      return view;
    } catch (error) {
      setFailure(error);
      throw error;
    }
  };
  const organization = async (body: CreateOrganizationInput) => {
    const view = await saved(() => createOrg.submit(body));
    setCreated({ kind: 'organization', organization: view });
  };
  const plant = async (body: CreatePlantInput) => {
    const view = await saved(() => createPlant.submit(body));
    setCreated({ kind: 'plant', plant: view, organization: organizations.find((org) => org.id === view.organizationId) });
  };
  return {
    busy: createOrg.isPending || createPlant.isPending,
    created,
    failure,
    organization,
    plant,
    /** back to the form after a refusal */
    clearFailure: () => setFailure(null),
    /** "Add another": a fresh form */
    reset: () => {
      setCreated(null);
      setFailure(null);
    },
  };
}
