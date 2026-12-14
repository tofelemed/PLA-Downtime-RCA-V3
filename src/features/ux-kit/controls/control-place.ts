import { createContext, createElement, useContext, type ReactNode } from 'react';
import type { VariantProps } from 'class-variance-authority';
import type { buttonVariants } from './button-variants';

/**
 * Where a control sits (owner 14 Dec 2026, "Control sizes follow their place"): beside the 18 px page title
 * (`header`, 32 px / 13 px), beside a 14 px card title (`card`, 28 px / 12 px) or inside a table row (`row`,
 * 24 px / 12 px). Below 768 px every place keeps the 40 px touch height (P01 D3).
 */
export type ControlPlace = 'header' | 'card' | 'row';

const ControlPlaceContext = createContext<ControlPlace | null>(null);

export interface ControlPlaceProviderProps {
  /** the place of every control inside; `null` resets it (a dialog or popover opened from a card head or a row) */
  place: ControlPlace | null;
  children: ReactNode;
}

/**
 * Sets the place once for a slot (`PageHeader` actions, the shared card heads, `DataTable` rows): the kit's button,
 * selects, inputs, date fields, chips and tabs read it as their default size; an explicit size prop still wins.
 */
export function ControlPlaceProvider({ place, children }: ControlPlaceProviderProps) {
  return createElement(ControlPlaceContext.Provider, { value: place }, children);
}

/** The place of the control, or null outside any slot (forms, dialogs, page bodies). */
export function useControlPlace(): ControlPlace | null {
  return useContext(ControlPlaceContext);
}

/**
 * Height and text of a field-like control (native select, select trigger, search field, date field) by its place.
 * Outside any slot it is the header size, the kit's default since P01 D3.
 */
const FIELD_SIZE: Record<ControlPlace, string> = {
  header: 'h-8 text-[13px] max-md:h-10',
  card: 'h-7 text-xs max-md:h-10',
  row: 'h-6 text-xs max-md:h-10',
};

export function fieldSizeClass(place: ControlPlace | null): string {
  return FIELD_SIZE[place ?? 'header'];
}

/** The field size of the place the control sits in. */
export function useFieldSizeClass(): string {
  return fieldSizeClass(useControlPlace());
}

/** A native `<select>` of a filter bar, card head or row, without its size (border, fill, padding). */
export const NATIVE_SELECT_BASE_CLASS = 'rounded-md border border-input bg-background px-2';

/** A native `<select>` sized by its place: 32 px in a page header (and outside any place), 28 px in a card head, 24 px in a row. */
export function useNativeSelectClass(): string {
  return `${NATIVE_SELECT_BASE_CLASS} ${useFieldSizeClass()}`;
}

/**
 * A box-shaped control that is not a `Button` (a chip such as "Clear dates ×", a toggle of a toggle group, a header
 * tab link): the height, side padding and text of the place's buttons.
 */
const BOX_SIZE: Record<ControlPlace, string> = {
  header: 'h-8 px-3 text-[13px]',
  card: 'h-7 px-2.5 text-xs',
  row: 'h-6 px-2 text-xs',
};

export function boxSizeClass(place: ControlPlace | null): string {
  return BOX_SIZE[place ?? 'header'];
}

/**
 * A segmented control on a bordered track (a view row, the ledger toggle): the track (1 px border, 2 px padding)
 * is the place's height, so each segment is 6 px shorter.
 */
const SEGMENT_SIZE: Record<ControlPlace, { track: string; item: string }> = {
  header: { track: 'p-0.5', item: 'inline-flex h-[26px] items-center px-2.5 py-0 text-[13px]' },
  card: { track: 'p-0.5', item: 'inline-flex h-[22px] items-center px-2 py-0 text-xs' },
  row: { track: 'p-0.5', item: 'inline-flex h-[18px] items-center px-1.5 py-0 text-xs' },
};

export function segmentSizeClasses(place: ControlPlace): { track: string; item: string } {
  return SEGMENT_SIZE[place];
}

type ButtonSize = VariantProps<typeof buttonVariants>['size'];

/** The text button of each place: header 32 px, card head 28 px, table row 24 px (owner 14 Dec 2026). */
const PLACE_SIZE: Record<ControlPlace, NonNullable<ButtonSize>> = { header: 'default', card: 'sm', row: 'xs' };
/** The square icon button of each place: `icon` is a shape, its side follows the place like the text buttons. */
const PLACE_ICON_SIZE: Record<ControlPlace, NonNullable<ButtonSize>> = { header: 'icon', card: 'icon-sm', row: 'icon-xs' };

/** A button's size: an explicit size wins; none takes the place's size; `icon` takes the place's square. No place: as given. */
export function buttonSizeFor(size: ButtonSize, place: ControlPlace | null): ButtonSize {
  if (!place) return size;
  if (size === 'icon') return PLACE_ICON_SIZE[place];
  return size ?? PLACE_SIZE[place];
}
