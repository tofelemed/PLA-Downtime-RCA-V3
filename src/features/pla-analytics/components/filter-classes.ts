import { NATIVE_SELECT_BASE_CLASS, fieldSizeClass, useNativeSelectClass } from '@/features/ux-kit/controls/control-place';

/** A filter-bar select at the page-header size: 32 px, 13 px text (40 px below 768 px, P01 D3). */
export const SELECT_CLASS = `${NATIVE_SELECT_BASE_CLASS} ${fieldSizeClass('header')}`;
/** A labelled filter control: its label stacked above it. */
export const FIELD_CLASS = 'flex flex-col gap-1.5';

/** The filter select's class in its place (owner 14 Dec 2026): 32 px in the page header, 28 px in a card head, 24 px in a row. */
export const useSelectClass = useNativeSelectClass;
