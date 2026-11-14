import { useCapabilities } from '@/features/auth/use-capabilities';

export interface RcaLibraryAccess {
  /** besides the master-data administrators: RCA writers open the library (page 54 Ask 54.1, owner D24) */
  alsoAllowed: boolean;
  /** the server's master-data writers change it (manager approvers, master-data administrators); reliability engineers read */
  canWrite: boolean;
}

/** Who opens and who changes the RCA library's five pages, as the server allows (page 54 X-2 / Ask 54.1). */
export function useRcaLibraryAccess(): RcaLibraryAccess {
  const { canWriteRca, canWriteCodes } = useCapabilities();
  return { alsoAllowed: canWriteRca, canWrite: canWriteCodes };
}
