import { useLocation } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { PageFootStrip } from '@/features/ux-kit/band';
import { revisionText } from '../model/event-header';
import { nextViewOf, viewOf } from '../model/event-views';

export interface EventFootStripProps {
  event: ProductionEventView;
  /** the newest revision of the history; null while it loads */
  latestRevision: number | null;
}

/**
 * The event page's foot strip (page 30 ruling 7): "Revision 6" and "Next: <view> →" in the views' order, none after the
 * last view; the link keeps the page's way back.
 */
export function EventFootStrip({ event, latestRevision }: EventFootStripProps) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const next = nextViewOf(viewOf(params.get('tab'), event.classification.physicalType === 'downtime'), event.classification.physicalType === 'downtime');
  if (next) params.set('tab', next.value);
  const to = `${location.pathname}?${params.toString()}`;
  return <PageFootStrip testId="event-foot-strip" summary={revisionText(latestRevision) ?? undefined} next={next ? { to, label: next.label, state: location.state } : undefined} />;
}
