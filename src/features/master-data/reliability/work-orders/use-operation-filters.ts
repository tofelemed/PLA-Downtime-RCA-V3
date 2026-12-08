import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * Filters in the URL (`?assetId=`, `?eventId=` from a stop's page), so Back and links keep them. A change is laid onto
 * the address written last, so two changes made before the router shows the first both stay (filter race).
 */
export function useOperationFilters() {
  const [params, setParams] = useLatestSearchParams();
  const assetId = params.get('assetId') ?? '';
  const eventId = params.get('eventId') ?? '';
  const set = (key: 'assetId' | 'eventId', value: string) =>
    setParams(
      (latest) => {
        const next = new URLSearchParams(latest);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  return { assetId, eventId, set };
}
