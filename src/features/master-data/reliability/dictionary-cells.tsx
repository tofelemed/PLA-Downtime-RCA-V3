import type { ReactNode } from 'react';
import type { FailureDictionaryEntryView } from '@/api/v2/types/failure-dictionary';
import { Button } from '@/features/ux-kit/controls/button';
import { dictionaryEntryName } from './dictionary-entry-name';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

type Entry = FailureDictionaryEntryView;

/** The name with "(pending)"; the entry's description, when the server sends one, on hover (one value per cell). */
export function NameCell({ entry }: { entry: Entry }): ReactNode {
  return <span title={entry.description ?? undefined}>{dictionaryEntryName(entry)}</span>;
}

/** "Retire" per row, small and grey, named by the entry it retires (page 50 ruling 13). */
export function RetireButton({ entry, onRetire }: { entry: Entry; onRetire: (entry: Entry) => void }) {
  return (
    <Button size="sm" variant="secondary" className="whitespace-nowrap" aria-label={`Retire ${codeNameLabel(entry)}`} onClick={() => onRetire(entry)}>
      Retire
    </Button>
  );
}
