import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { AccountingPoliciesService } from '../periods/accounting-policies.service';
import { parseOeePolicy } from '../periods/engine-policy-bodies';
import {
  StopEventOptions,
  stopEventSettings,
} from '../periods/stop-event-options';
import { policyNotApproved } from '../policies/policy-errors';
import { UnitScope } from './derived-stop-writer';

export interface StopEventSettingsInForce {
  settings: StopEventOptions;
  /** the `oee_policy` version that supplied them */
  policyVersionId: string | null;
}

/**
 * Stop-event settings of a unit at an instant: the `stopEvents` option of the `oee_policy` version in
 * force (unit override, else tenant-wide; none is 422 POLICY_NOT_APPROVED, owner N4) over the pilot defaults.
 * Reads `oee_policy` only: a tolerance or loss-accounting version still awaiting sign-off never blocks
 * derived stops (N06).
 */
@Injectable()
export class StopEventSettingsService {
  constructor(private readonly policies: AccountingPoliciesService) {}

  async resolve(
    manager: EntityManager,
    scope: UnitScope,
    at: Date,
  ): Promise<StopEventSettingsInForce> {
    const oee = await this.policies.findInForce(
      manager,
      scope,
      'oee_policy',
      at,
    );
    if (!oee) throw policyNotApproved('oee_policy', scope.unitId);
    return {
      settings: stopEventSettings(parseOeePolicy(oee.body)),
      policyVersionId: oee.id,
    };
  }
}
