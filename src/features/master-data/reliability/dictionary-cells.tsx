import type { ReactNode } from 'react';
import type { FailureDictionaryEntryView } from '@/api/v2/types/failure-dictionary';
import { Button } from '@/features/ux-kit/controls/button';
import { dictionaryEntryName } from './dictionary-entry-name';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

type Entry = FailureDictionaryEntryView;

/** The name with "(pending)" and, when the server sends one, the entry's description as a muted second line. */
export function NameCell({ entry }: { entry: Entry }): ReactNode {
  return (
    <span className="block">
      <span className="block">{dictionaryEntryName(entry)}</span>
      {entry.description && <span className="block text-xs text-muted-foreground">{entry.description}</span>}
    </span>
  );
}

/** "Retire" per row, named by the entry it retires (page 50 ruling 13). */
export function RetireButton({ entry, onRetire }: { entry: Entry; onRetire: (entry: Entry) => void }) {
  return (
    <Button size="sm" variant="ghost" className="whitespace-nowrap" aria-label={`Retire ${codeNameLabel(entry)}`} onClick={() => onRetire(entry)}>
      Retire
    </Button>
  );
}
