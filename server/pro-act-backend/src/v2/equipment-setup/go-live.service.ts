import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Clock } from '../../common/clock/clock';
import {
  RequestContext,
  requireTenantId,
} from '../../common/context/request-context';
import { Unit } from '../../unit/unit.entity';
import { recordRetired } from '../master-data/common/master-data-errors';
import { writerStamp } from '../master-data/common/master-data-writer';
import { liveBasisOf, UnitV2View } from '../units/unit-v2.view';
import { UnitsV2Service } from '../units/units-v2.service';
import { EquipmentReadinessService } from './equipment-readiness.service';
import { gateVerdict } from './go-live-gate';
import { GoLiveCheckV2View } from './go-live-v2.view';
import { GoLiveV2Dto } from './go-live-v2.dto';
import { check } from './readiness-checks';
import { ReadinessIntakeService } from './readiness-intake.service';
import { ReadinessStore } from './readiness-store';
import { ReadinessCheckView, ReadinessStatus } from './readiness-v2.view';

/** The gate reads 31 days from `from` (the readiness maximum). */
const GATE_WINDOW_MS = 31 * 86_400_000;

const PROFILE_PRODUCTS_SQL = `SELECT DISTINCT "product_id" FROM "production_profiles"
  WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "state" = 'approved' AND "effective_from" <= $3
    AND ("effective_to" IS NULL OR "effective_to" > $3)
  ORDER BY "product_id"`;

/** Severity of a status when one check is read for several products: the worst one is kept. */
const SEVERITY: Record<ReadinessStatus, number> = {
  missing: 4,
  needs_attention: 3,
  not_checked: 2,
  optional: 1,
  ready: 0,
};

/** One check per id over every product's readiness: the worst status wins. */
function mergeChecks(
  lists: readonly ReadinessCheckView[][],
): ReadinessCheckView[] {
  const merged = new Map<string, ReadinessCheckView>();
  for (const item of lists.flat()) {
    const held = merged.get(item.id);
    if (!held || SEVERITY[item.status] > SEVERITY[held.status])
      merged.set(item.id, item);
  }
  return [...merged.values()];
}

/**
 * The go-live gate (7.8, D-P7-10, R9): a unit is marked live only when every gate check passes over
 * [from, from + 31 d) for each product of its approved profiles in force at `from`. In P7 "live" gates no calculation.
 */
@Injectable()
export class GoLiveService {
  constructor(
    private readonly readiness: EquipmentReadinessService,
    private readonly intake: ReadinessIntakeService,
    private readonly store: ReadinessStore,
    private readonly units: UnitsV2Service,
    private readonly clock: Clock,
  ) {}

  async check(
    context: RequestContext,
    unitId: string,
    from: Date = this.clock.now(),
  ): Promise<GoLiveCheckV2View> {
    const unit = await this.store.unit(context, unitId);
    const window = {
      unitId,
      from: from.toISOString(),
      to: new Date(from.getTime() + GATE_WINDOW_MS).toISOString(),
    };
    const facts = await this.intake.read(context, window, unit);
    const products = await this.profileProducts(context, unitId, from);
    const connectionId = facts.plaConnectionId ?? undefined;
    const targets: Array<string | undefined> = products.length
      ? products
      : [undefined];
    const lists = await Promise.all(
      targets.map(
        async (productId) =>
          (
            await this.readiness.read(context, {
              ...window,
              productId,
              connectionId,
            })
          ).checks,
      ),
    );
    const checks = products.length
      ? mergeChecks(lists)
      : withoutProfile(mergeChecks(lists));
    const verdict = gateVerdict(checks, facts.basis);
    return {
      unitId,
      from: window.from,
      live: liveOf(unit),
      passed: verdict.passed,
      failing: verdict.failing,
      checks,
    };
  }

  async goLive(
    context: RequestContext,
    unitId: string,
    dto: GoLiveV2Dto,
  ): Promise<UnitV2View> {
    const stamp = writerStamp(context);
    const now = this.clock.now();
    const from = dto.from ? new Date(dto.from) : now;
    if (from > now) {
      throw new BadRequestException({
        code: 'GO_LIVE_IN_FUTURE',
        message: 'A unit cannot be marked live from a future instant',
      });
    }
    // P7 review M9: the gate's readiness reads run before the transaction, so no pool connection waits while one holds
    // the unit row lock; under the lock only the unit's own state is checked again (retired, already live)
    const gate = await this.check(context, unitId, from);
    return this.store.manager.transaction(async (manager) => {
      await manager.query(`SELECT 1 FROM "units" WHERE "id" = $1 FOR UPDATE`, [
        unitId,
      ]);
      const unit = await this.units.find(context, unitId, manager);
      if (unit.retiredAt) throw recordRetired('unit');
      if (unit.liveFrom) throw alreadyLive(unit.liveFrom);
      if (!gate.passed) throw readinessFailed(gate.failing);
      await manager.getRepository(Unit).update(unitId, {
        liveFrom: from,
        liveBy: stamp.actorId,
        liveReadiness: { basis: 'gate', checks: gate.checks },
      });
      return this.units.view(context, unitId, manager);
    });
  }

  private async profileProducts(
    context: RequestContext,
    unitId: string,
    at: Date,
  ): Promise<string[]> {
    const rows = await this.store.manager.query<Array<{ product_id: string }>>(
      PROFILE_PRODUCTS_SQL,
      [requireTenantId(context), unitId, at],
    );
    return rows.map((row) => row.product_id);
  }
}

/** No approved profile in force at `from`: the gate's `profile` check fails, whatever the window coverage said. */
function withoutProfile(checks: ReadinessCheckView[]): ReadinessCheckView[] {
  const missing = check('profile', 'missing', 'No approved production profile');
  return [...checks.filter((item) => item.id !== 'profile'), missing];
}

function liveOf(unit: Unit): GoLiveCheckV2View['live'] {
  const basis = liveBasisOf(unit);
  if (!unit.liveFrom || !basis) return null;
  return { from: unit.liveFrom.toISOString(), by: unit.liveBy ?? null, basis };
}

/** 422 `READINESS_FAILED` naming the failing gate checks. */
function readinessFailed(
  failing: readonly ReadinessCheckView[],
): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: 'READINESS_FAILED',
    message: `The unit cannot go live: ${failing.map((item) => item.label).join(', ')}`,
    details: { failing },
  });
}

/** 409 `UNIT_ALREADY_LIVE`. */
function alreadyLive(since: Date): ConflictException {
  return new ConflictException({
    code: 'UNIT_ALREADY_LIVE',
    message: `The unit is already live since ${since.toISOString()}`,
    details: { liveFrom: since.toISOString() },
  });
}
