import { DeclaredFigures } from '../../../../../domain/events/declared-figures';
import {
  EventFacts,
  FactRecord,
} from '../../../../../production-event/revisions/event-facts';
import { PlaDeclaredMessage, PlaReason } from '../message-types/pla-declared';
import { piSourceFact } from './gateway-message';

/**
 * The declared figures of a `pla_declared` message (06 §5): planned / actual good / shortfall as sent (the
 * shortfall signed, P3-7), the shortfall's unit of measure, the PI flag of the actual with the weigher fault and the
 * note, the status, no plan reference, and the totaliser tag (the first PI point) with the event frame.
 */
export function plaDeclaredFigures(
  message: PlaDeclaredMessage,
): DeclaredFigures {
  const quality = message.measurementQuality;
  const pi = message.piSource;
  return {
    planned: message.planned.value,
    actual: message.actualGood.value,
    shortfall: message.shortfall.value,
    uom: message.shortfall.uom,
    measurementQuality: quality?.flag ?? null,
    weigherFault: quality?.weigherFault ?? null,
    qualityNote: quality?.note ?? null,
    sourceStatus: message.status,
    plan: null,
    piSource: pi
      ? { actualTag: pi.points[0] ?? null, eventFrameId: pi.eventFrameId }
      : null,
  };
}

/**
 * The source facts of a `pla_declared` revision: the plant's production date, shift name, cadence and product code
 * (Phase 4 matches the period by them), the reason split as sent (applied as coding by 3.4 only when complete,
 * P3-6) and the PI provenance.
 */
export function plaSourceFacts(message: PlaDeclaredMessage): EventFacts {
  return {
    productionDate: message.productionDate,
    shiftName: message.shiftName,
    cadence: message.cadence,
    productCode: message.productCode,
    reasonSplit: message.reasons?.map(splitItemOf) ?? null,
    piSource: piSourceFact(message.piSource),
  };
}

/** One split item: the code with its quantity and unit, or with its share of the shortfall. */
function splitItemOf(reason: PlaReason): FactRecord {
  if (reason.quantity) {
    return {
      reasonCode: reason.reasonCode,
      quantity: reason.quantity.value,
      uom: reason.quantity.uom,
    };
  }
  return { reasonCode: reason.reasonCode, share: reason.share };
}
