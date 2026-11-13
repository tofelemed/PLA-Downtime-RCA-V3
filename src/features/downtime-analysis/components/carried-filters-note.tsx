import { WarningNote } from '@/features/ux-kit/report-look';
import { notAppliedKinds, notAppliedText, type StopsView } from '../model/carried-filters';
import type { DowntimeFilters } from '../model/downtime-filters';

/**
 * Page 14 ruling 6: when products, shifts, crews or "Include micro-stops" (or, on the timeline, a schedule class) are
 * carried here in the URL from another page, one warning note says the view does not apply them. Nothing otherwise.
 */
export function CarriedFiltersNote({ filters, view }: { filters: DowntimeFilters; view: StopsView }) {
  const text = notAppliedText(notAppliedKinds(filters, view), view);
  if (!text) return null;
  const cut = text.indexOf(':') + 1;
  return (
    <WarningNote lead={text.slice(0, cut)} testId="carried-filters-note">
      {text.slice(cut + 1)}
    </WarningNote>
  );
}
