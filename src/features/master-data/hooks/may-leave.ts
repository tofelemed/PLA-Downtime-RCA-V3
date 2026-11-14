import { hasLeaveHost, requestLeave } from '@/features/ux-kit/leave-confirmation';
import { DEFAULT_UNSAVED_MESSAGE } from '@/features/ux-kit/use-unsaved-changes-guard';

/**
 * The app's unsaved-changes question (its dialog, else the browser's) before a record page's band opens another record
 * (page 47 ruling 17, page 49): the shared guard catches links and history, not a choice in the band's field.
 */
export async function mayLeave(dirty: boolean): Promise<boolean> {
  if (!dirty) return true;
  return hasLeaveHost() ? requestLeave(DEFAULT_UNSAVED_MESSAGE) : window.confirm(DEFAULT_UNSAVED_MESSAGE);
}
