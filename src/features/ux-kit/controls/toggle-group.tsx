import * as React from 'react';
import { ToggleGroupItem as UiToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { boxSizeClass, useControlPlace } from './control-place';

export { ToggleGroup } from '@/components/ui/toggle-group';

/**
 * The Forge toggle (owner 14 Dec 2026, sizes follow the place): in a page header 32 px / 13 px, in a card head
 * 28 px / 12 px, in a table row 24 px / 12 px; outside any place the generated look. Drop-in for the generated
 * `ToggleGroupItem`; a size class the caller passes still wins.
 */
export const ToggleGroupItem = React.forwardRef<React.ElementRef<typeof UiToggleGroupItem>, React.ComponentPropsWithoutRef<typeof UiToggleGroupItem>>(
  ({ className, ...props }, ref) => {
    const place = useControlPlace();
    return <UiToggleGroupItem ref={ref} className={cn(place && boxSizeClass(place), className)} {...props} />;
  },
);
ToggleGroupItem.displayName = 'ToggleGroupItem';
