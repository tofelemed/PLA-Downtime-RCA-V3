import { useState } from 'react';
import type { CodeCreateBody } from '@/api/v2/queries/codes-admin';
import type { CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { type CodeForm, createBodyOf, EMPTY_CODE_FORM, LIBRARIES } from '../model/code-fields';

/**
 * Values of the new-code dialog: the code, the parent and every field the edit form has (B2, `CodeForm`); `reset`
 * empties them for "Add another" (the proposed parent stays).
 */
export function useNewCodeForm(library: CodeLibraryPath, initialParent: string) {
  const [code, setCode] = useState('');
  const [fields, setFields] = useState<CodeForm>(EMPTY_CODE_FORM);
  const [parent, setParent] = useState(initialParent);
  const set = (key: keyof CodeForm) => (value: string | null) => setFields((current) => ({ ...current, [key]: value ?? '' }));
  const body = (): CodeCreateBody => createBodyOf(LIBRARIES[library], code, fields, parent);
  const reset = () => {
    setCode('');
    setFields(EMPTY_CODE_FORM);
  };
  return { code, setCode, name: fields.name, setName: set('name'), fields, set, parent, setParent, body, reset };
}
