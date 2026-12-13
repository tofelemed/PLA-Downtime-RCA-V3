import { plural } from '../../common/helpers/plural';
import type { PeriodGrain } from '../../domain/cadence/period-grain';
import type { LossBasis } from '../../periods/loss-accounting-policy';
import { check } from './readiness-checks';
import { ReadinessCheckView } from './readiness-v2.view';

/**
 * `cadence` (7.8): the PLA cadence row in force; a PLA unit (declared loss accounting while a gateway connection is
 * active) without one cannot be accounted declared.
 */
export function cadenceCheck(facts: {
  cadence: { grain: PeriodGrain; fromDate: string } | null;
  plaUnit: boolean;
}): ReadinessCheckView {
  if (facts.cadence) {
    return check(
      'cadence',
      'ready',
      `PLA per ${facts.cadence.grain} from ${facts.cadence.fromDate}`,
    );
  }
  if (facts.plaUnit) {
    return check(
      'cadence',
      'needs_attention',
      'Loss accounting is declared for this unit and a gateway connection is active, but the unit has no approved PLA cadence: request one (per shift or per day).',
    );
  }
  return check('cadence', 'ready', 'Computed basis: one period per shift');
}

/**
 * `message_types` (7.8; MQTT simplification 2026-12-12): an active gateway connection; on a declared unit also declared
 * loss accounting (`plaUnit`). OT sends no measurements any more, so a computed unit needs no signal.
 */
export function messageTypesCheck(facts: {
  basis: LossBasis;
  gateways: number;
  plaUnit: boolean;
}): ReadinessCheckView {
  if (facts.gateways === 0) {
    return check(
      'message_types',
      'missing',
      'No active gateway connection: add one in the guide (broker and topic prefix).',
    );
  }
  if (facts.basis === 'declared' && !facts.plaUnit) {
    return check(
      'message_types',
      'needs_attention',
      'Declared unit: approve declared loss accounting for it so the gateway’s PLA messages are used.',
    );
  }
  return check(
    'message_types',
    'ready',
    facts.basis === 'declared'
      ? 'An active gateway connection sends this unit’s PLA.'
      : 'An active gateway connection sends this unit’s stops.',
  );
}

/** A saved MQTT connection: the one asked for (`connectionId`), else every connection of the plant. */
export interface ConnectionFacts {
  /** the connection asked for; undefined when none was named */
  selected?: { sourceType: string; isActive: boolean };
  /** active MQTT connections of the plant */
  activeMqtt: number;
}

/**
 * `connection` (MQTT simplification 2026-12-12): a saved, active MQTT connection — the selected one, else any of the
 * plant's. Configuration only, not current broker reachability; no signal binds a unit to a connection any more.
 */
export function connectionCheck(facts: ConnectionFacts): ReadinessCheckView {
  const selected = facts.selected;
  if (selected) {
    return selected.sourceType === 'mqtt' && selected.isActive
      ? check(
          'connection',
          'ready',
          'The selected MQTT connection is saved and active. This checks configuration, not current broker reachability.',
        )
      : check(
          'connection',
          'needs_attention',
          'The selected connection is inactive or is not MQTT.',
        );
  }
  if (facts.activeMqtt === 0) {
    return check(
      'connection',
      'missing',
      'Add an MQTT connection in the guide (broker and topic prefix).',
    );
  }
  return check(
    'connection',
    'ready',
    `${plural(facts.activeMqtt, 'saved active MQTT connection', 'saved active MQTT connections')} on this plant. This checks configuration, not current broker reachability.`,
  );
}
