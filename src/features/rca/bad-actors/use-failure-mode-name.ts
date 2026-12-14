import { useFailureDictionary } from '@/api/v2/queries/failure-dictionary';
import { humanize } from '@/features/ux-kit/labels';
import { failureModeText } from './bad-actor-model';

/** A failure-mode identity in words. */
export type ModeName = (identity: string | null) => string;

/**
 * The failure mode in words (QA PLA M5): the dictionary name of a `mode:<code>` identity (codes are matched
 * case-insensitively, as the server normalizes them), else the humanized text; never the raw key.
 */
export function useFailureModeName(enabled: boolean): ModeName {
  const { entries } = useFailureDictionary(enabled);
  return (identity) => {
    if (!identity?.startsWith('mode:')) return failureModeText(identity);
    const code = failureModeText(identity);
    const entry = entries.find((e) => e.kind === 'failure_mode' && e.code.trim().toLowerCase() === code);
    return entry?.name ?? humanize(code);
  };
}
