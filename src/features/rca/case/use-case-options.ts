import { useMemo, useState } from 'react';
import { useRcaCases } from '@/api/v2/queries/rca-cases';
import type { ObjectSearchOption } from '@/features/ux-kit/band';
import { useDebouncedValue } from '@/features/ux-kit/use-debounced-value';
import { statusLabel } from '../model/rca-labels';

/**
 * The band selector's choices (page 19 ruling 2): the plant's investigations from `GET /v2/rcas?q=`, newest first, 20 a
 * page, each "<title> · <status>" (the status word is the option's hint), read once the field is first used (focus or
 * press, like the knowledge entry field) and searched on the server as the user types.
 */
export function useCaseOptions(): { options: ObjectSearchOption[]; load: () => void; search: (query: string) => void } {
  const [wanted, setWanted] = useState(false);
  const [query, setQuery] = useState('');
  const q = useDebouncedValue(query.trim(), 300);
  const cases = useRcaCases({ q: q || undefined }, wanted);
  const options = useMemo(() => cases.items.map((item) => ({ value: item.id, label: `${item.title} · ${statusLabel(item.status)}` })), [cases.items]);
  return { options, load: () => setWanted(true), search: setQuery };
}
