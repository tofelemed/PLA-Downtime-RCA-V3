import { useState } from 'react';
import type { CodeCreateBody } from '@/api/v2/queries/codes-admin';
import type { CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { nameWithFollowingCode } from '@/features/ux-kit/format/gateway-code';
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
  // the code follows the name until the user types one (owner 10 Dec: shown and editable, never generated out of sight)
  const setName = (name: string) => {
    const next = nameWithFollowingCode({ code, name: fields.name }, name);
    if (next.code !== undefined) setCode(next.code);
    setFields((current) => ({ ...current, name }));
  };
  const reset = () => {
    setCode('');
    setFields(EMPTY_CODE_FORM);
  };
  return { code, setCode, name: fields.name, setName, fields, set, parent, setParent, body, reset };
}
