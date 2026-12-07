import { useQueryClient } from '@tanstack/react-query';
import { v2Request } from '@/api/v2/client';
import { v2Keys } from '@/api/v2/queries/query-keys';
import { useV2Command } from '@/api/v2/queries/use-v2-command';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { MasterProductView } from '../api/master-data-types';
import { PRODUCTS } from '../api/record-resource';

export interface PlantEnablementInput {
  product: MasterProductView;
  enabled: boolean;
}

/**
 * 5.3a: PUT / DELETE `/products/{id}/plant-enablement` (Idempotency-Key). Enabling answers the product; disabling
 * answers 204, so the cached product is updated with `enabledAtPlant: false`. Product lists are invalidated.
 */
export function usePlantEnablement() {
  const tenantId = useV2TenantId();
  const queryClient = useQueryClient();
  return useV2Command<PlantEnablementInput, MasterProductView>({
    run: async ({ input, idempotencyKey }) => {
      const path = `${PRODUCTS.path}/${input.product.id}/plant-enablement`;
      if (input.enabled) return (await v2Request<MasterProductView>({ method: 'PUT', path, body: {}, idempotencyKey })).data;
      await v2Request<unknown>({ method: 'DELETE', path, idempotencyKey });
      return { ...input.product, enabledAtPlant: false };
    },
    changes: (_input, result) => {
      if (!tenantId) return null;
      queryClient.setQueryData(v2Keys.detail(tenantId, PRODUCTS.resource, result.id, PRODUCTS.path), result);
      return { tenantId, entityType: PRODUCTS.entityType, entityId: result.id };
    },
  });
}
