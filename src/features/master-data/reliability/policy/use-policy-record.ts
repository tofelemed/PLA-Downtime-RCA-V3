import { useState } from 'react';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { policySaveResult, type RecordedPolicyVersion } from './policy-save-result';

/** What a version sent for approval reports on the success screen. */
export interface PolicySent {
  title: string;
  message: string;
}

export interface PolicyRecord {
  /** the version was sent: the success screen */
  sent: PolicySent | null;
  /** the refusal: the failure screen (null when none) */
  failure: unknown;
  /** runs the record command; success → `sent`, a refusal → `failure` (never thrown) */
  record: <T extends RecordedPolicyVersion>(work: () => Promise<T>) => Promise<void>;
  clearFailure: () => void;
}

/**
 * The outcome of one "Propose" dialog (C02): the version sent for a second person's approval, with which version and
 * where it applies (`policySaveResult`), or the server's refusal. The dialog keeps the input for "Back to the form".
 */
export function usePolicyRecord(what: string, unitId: string, format: Pick<ReliabilityFormat, 'dateTime'>): PolicyRecord {
  const [sent, setSent] = useState<PolicySent | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const record = async <T extends RecordedPolicyVersion>(work: () => Promise<T>) => {
    setFailure(null);
    try {
      const saved = await work();
      const result = policySaveResult({ what, saved, unitId, dateTime: format.dateTime });
      setSent({ title: result.title, message: result.message ?? '' });
    } catch (error) {
      setFailure(error);
    }
  };
  return { sent, failure, record, clearFailure: () => setFailure(null) };
}
