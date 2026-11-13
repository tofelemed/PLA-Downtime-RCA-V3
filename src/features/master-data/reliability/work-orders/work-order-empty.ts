import type { DataTableEmpty } from '@/features/ux-kit/data-table';

export interface WorkOrderEmptyInput {
  /** the reader imports the CMMS export (work-order writers) */
  writer?: boolean;
  assetId?: string;
  eventId?: string;
}

const TITLE = 'No operations';

/**
 * Why the operations list is empty (page 26 ruling 14): one stop chosen, then one asset, then whether the reader can
 * import the export or only read the list.
 */
export function emptyOf({ writer = false, assetId, eventId }: WorkOrderEmptyInput): DataTableEmpty {
  if (eventId) return { title: TITLE, text: 'No operations linked to this stop.' };
  if (assetId) return { title: TITLE, text: 'No operations on this asset.' };
  if (writer) return { title: TITLE, text: 'Import the CMMS export to record active repair time.' };
  return { title: TITLE, text: 'No operations imported yet.' };
}
