import { useState } from 'react';
import { useCreateRcaCase, useLinkEventToRca } from '@/api/v2/queries/rca-commands';
import type { EventEvidencePackageView } from '@/api/v2/types/rca';
import { buildNewCaseBody } from '../model/rca-form';
import { useRcaFormat } from '../use-rca-format';
import type { StartFormState } from './use-start-form';
import { useLossLineLink } from './use-loss-line-link';

/** What the save did: the investigation opened (or the event added to it), and the loss line's refusal if any. */
export interface StartDone {
  caseId: string;
  title: string;
  /** false when the event was added to an existing investigation */
  created: boolean;
  /** the loss line could not be linked after the investigation was saved; null when linked or none to link */
  lossLineRefusal: unknown;
}

export interface StartSubmitInput {
  eventId: string | null;
  evidence: EventEvidencePackageView | undefined;
  lossLineId: string | null;
}

/** A rejected command's error, never undefined (an outcome needs something to describe). */
const refusalOf = (error: unknown): unknown => error ?? new Error('The request was refused');

/**
 * Saves Start investigation with the same requests and payloads as before the step form (owner P03 D10): a standalone
 * start creates the case (`POST /v2/rcas`), an event start links the event to a new or an existing case
 * (`POST /v2/production-events/{id}/rca-link`); a loss line is linked after either. Nothing navigates: the step form shows
 * the outcome. A new case starts without a priority unless one was chosen (owner P03 D11).
 */
export function useStartSubmit({ eventId, evidence, lossLineId }: StartSubmitInput) {
  const { timezone } = useRcaFormat();
  const create = useCreateRcaCase();
  const link = useLinkEventToRca();
  const followUp = useLossLineLink(lossLineId);
  const [done, setDone] = useState<StartDone | null>(null);
  const [refusal, setRefusal] = useState<unknown>(null);
  const save = async (state: StartFormState): Promise<{ id: string; title: string } | null> => {
    const body = buildNewCaseBody(state.form, timezone);
    if (!eventId) return create.submit(body).then((rca) => ({ id: rca.id, title: rca.title }));
    const reason = state.reason.trim() || undefined;
    const request = state.mode === 'existing' ? { rcaId: state.selected ?? '', reason } : { create: { ...body, unitId: evidence?.event.unitId ?? state.form.unitId }, reason };
    return link.submit({ eventId, body: request }).then((result) => ({ id: result.rca.id, title: result.rca.title }));
  };
  const submit = async (state: StartFormState) => {
    setRefusal(null);
    const saved = await save(state).catch((error: unknown) => {
      setRefusal(refusalOf(error));
      return null;
    });
    if (!saved) return;
    const lossLineRefusal = await followUp.finish(saved.id);
    setDone({ caseId: saved.id, title: saved.title, created: !eventId || state.mode === 'new', lossLineRefusal });
  };
  return { submit, done, refusal, clearRefusal: () => setRefusal(null), pending: create.isPending || link.isPending || followUp.isPending };
}
