import { PRODUCT_AVAILABILITY_LABELS } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import type { ProductAvailability } from '../api/master-data-types';

/** Who can use a product, as classification: one neutral badge (design system §13 rule 6; page 49 rulings 4, 6). */
export function AvailabilityBadge({ value }: { value: ProductAvailability }) {
  return <StatusBadge tone="neutral">{PRODUCT_AVAILABILITY_LABELS[value]}</StatusBadge>;
}
