import { DeclaredFigures } from '../../../../../domain/events/declared-figures';
import {
  EventFacts,
  FactRecord,
} from '../../../../../production-event/revisions/event-facts';
import { PlaDeclaredMessage, PlaReason } from '../message-types/pla-declared';

/**
 * The declared figures of a PLA message: planned / actual good / shortfall as sent (the shortfall signed, P3-7), in
 * tonnes, and the status. `estimated: true` (the actual is an estimate, e.g. after a weigher fault) is a weigher
 * fault with the actual `SUBSTITUTED`; `estimated: false` a `GOOD` actual; not stated, neither is known. No plan
 * reference and no PI provenance.
 */
export function plaDeclaredFigures(
  message: PlaDeclaredMessage,
): DeclaredFigures {
  const { estimated } = message;
  return {
    planned: message.planned.value,
    actual: message.actualGood.value,
    shortfall: message.shortfall.value,
    uom: message.shortfall.uom,
    measurementQuality:
      estimated === null ? null : estimated ? 'SUBSTITUTED' : 'GOOD',
    weigherFault: estimated,
    qualityNote: null,
    sourceStatus: message.status,
    plan: null,
    piSource: null,
  };
}

/**
 * The source facts of a PLA revision: the plant's production date, shift name, cadence and product code as sent
 * (Phase 4 matches the period by them), and the reason split as sent (applied as coding only when complete, P3-6).
 */
export function plaSourceFacts(message: PlaDeclaredMessage): EventFacts {
  return {
    productionDate: message.productionDate,
    shiftName: message.shiftName,
    cadence: message.cadence,
    productCode: message.productCode,
    reasonSplit: message.reasons?.map(splitItemOf) ?? null,
  };
}

/** One split item: the code with its tonnes. */
function splitItemOf(reason: PlaReason): FactRecord {
  return {
    reasonCode: reason.reasonCode,
    quantity: reason.quantity.value,
    uom: reason.quantity.uom,
  };
}
