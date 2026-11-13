import type { ProductionEventView } from '@/api/v2/types/events';
import { useAssetNames } from '@/features/ux-kit/labels';
import { eventIdentity, type EventIdentity } from '../model/event-identity';
import { useEventHubEnv } from '../use-event-hub-env';
import { usePlantFormat } from './use-plant-format';

/** The event as the page's band and tab title state it (page 30 ruling 2); null until the event is loaded. */
export function useEventIdentity(event: ProductionEventView | undefined): EventIdentity | null {
  const env = useEventHubEnv();
  const assets = useAssetNames();
  const format = usePlantFormat();
  if (!event) return null;
  return eventIdentity(event, { unitName: env.unitName, assetName: assets.nameOf, shortDateTime: format.shortDateTime, shortSpan: format.shortSpan, shortDay: format.shortDay });
}
