import { useMemo } from 'react';
import { useAllCodes } from '@/api/v2/queries/reference-data';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { ReasonCodePicker } from '@/features/ux-kit/reason-code-picker/reason-code-picker';
import { usablePickerCodes } from '../model/usable-reason-codes';
import { useEventHubEnv } from '../use-event-hub-env';

export interface ReasonCodeSelectProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** allow "no reason" (clears the code on edit) */
  allowEmpty?: boolean;
  /** the event start: only the codes the server lists as usable then are offered (D-P7-5) */
  usableAt?: string;
}

type PickerProps = Omit<ReasonCodeSelectProps, 'usableAt' | 'allowEmpty'> & { emptyLabel: string | null };

/** The picker narrowed to the codes usable at `usableAt` (the server decides; the library keeps names and groups). */
function UsableReasonCodePicker({ usableAt, ...props }: PickerProps & { usableAt: string }) {
  const { allReasonCodes } = useEventHubEnv();
  const usable = useAllCodes('reason-codes', { usableAt });
  const codes = useMemo(() => usablePickerCodes(allReasonCodes, flattenPages(usable.data?.pages)), [allReasonCodes, usable.data]);
  return <ReasonCodePicker {...props} codes={codes} labelCodes={allReasonCodes} />;
}

/** Event Hub reason picker: the shared searchable, leaf-only picker over the plant's reason codes (FE-04); empty reads "— not coded —" (page 31 ruling 12). */
export function ReasonCodeSelect({ allowEmpty = true, usableAt, ...props }: ReasonCodeSelectProps) {
  const { allReasonCodes } = useEventHubEnv();
  const emptyLabel = allowEmpty ? '— not coded —' : null;
  if (usableAt) return <UsableReasonCodePicker {...props} emptyLabel={emptyLabel} usableAt={usableAt} />;
  return <ReasonCodePicker {...props} codes={allReasonCodes} emptyLabel={emptyLabel} />;
}
