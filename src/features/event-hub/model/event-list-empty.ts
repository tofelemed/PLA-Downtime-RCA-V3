import type { DataTableEmpty } from '@/features/ux-kit/data-table';

/** The empty list when a filter narrows it (and the default of lists that pass no text of their own). */
export const NO_EVENTS: DataTableEmpty = { title: 'No events', text: 'No event matches the filters in this window.' };

/** The empty list when nothing but the units and the window narrows it (page 29 ruling 19). */
export const NO_EVENTS_IN_WINDOW: DataTableEmpty = { title: 'No events', text: 'No events in this window.' };
