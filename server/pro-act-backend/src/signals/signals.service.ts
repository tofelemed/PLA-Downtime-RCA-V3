import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { RequestContext } from '../common/context/request-context';
import { scopedQuery } from '../common/query/scoped-query';
import { Signal } from './entities/signal.entity';

const SIGNALS_PER_JOB = 200;

/**
 * Signal definitions (plan 1.7, PI07, PI09): typed bindings of source streams to units. Since 12 Dec 2026 the MQTT
 * intake takes only `pla` and `downtime` messages (owner decision, plan `plans/MQTT_SIMPLIFICATION.md`), so no
 * source delivers samples any more and a new signal is refused (422 SIGNAL_BINDING_REMOVED). The stored signals and
 * their samples stay readable: recalculating old periods reads them.
 */
@Injectable()
export class SignalsService {
  constructor(
    @InjectRepository(Signal) private readonly signals: Repository<Signal>,
  ) {}

  /** Always 422 SIGNAL_BINDING_REMOVED: no intake path delivers samples to bind. */
  create(): Promise<Signal> {
    return Promise.reject(
      new UnprocessableEntityException({
        code: 'SIGNAL_BINDING_REMOVED',
        message:
          'Signals can no longer be created: the MQTT intake takes only pla and downtime messages (12 Dec 2026)',
      }),
    );
  }

  /** A signal of the caller's tenant (and unit scope); 404 for foreign or unknown ids. */
  async get(context: RequestContext, id: string): Promise<Signal> {
    const signal = await scopedQuery(this.signals, 's', {
      context,
      unitProperty: 'unitId',
    })
      .andWhere('s.id = :id', { id })
      .getOne();
    if (!signal) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Signal not found',
      });
    }
    return signal;
  }

  /**
   * Signals of one connection for an adapter read: the given ids (any version), or every current one;
   * at most 200 per job (D07 pilot sizing).
   */
  forConnection(
    tenantId: string,
    connectionId: string,
    ids?: string[],
  ): Promise<Signal[]> {
    return this.signals.find({
      where: ids?.length
        ? { tenantId, connectionId, id: In(ids) }
        : { tenantId, connectionId, effectiveTo: IsNull() },
      order: { createdAt: 'ASC', id: 'ASC' },
      take: SIGNALS_PER_JOB,
    });
  }
}
