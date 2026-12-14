import { useState } from 'react';

/** Which record's Details card shows the edit form: another record opened on the same route starts with its facts. */
export function useEditingToggle(recordId: string | undefined) {
  const [editingId, setEditingId] = useState<string | null>(null);
  return {
    editing: recordId !== undefined && editingId === recordId,
    start: () => setEditingId(recordId ?? null),
    stop: () => setEditingId(null),
  };
}
