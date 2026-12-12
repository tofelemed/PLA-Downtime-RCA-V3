import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutboxModule } from '../../../common/outbox/outbox.module';
import { ProductionEventModule } from '../../../production-event/production-event.module';
import { SignalsModule } from '../../../signals/signals.module';
import { IntakeEventsModule } from '../../events/intake-events.module';
import { IntakeModule } from '../../intake.module';
import { GatewayCodesModule } from './gateway/codes/gateway-codes.module';
import { GatewayFeedArrival } from './gateway/entities/gateway-feed-arrival.entity';
import { GatewayPointIssue } from './gateway/entities/gateway-point-issue.entity';
import { GatewayArrivals } from './gateway/monitoring/gateway-arrivals';
import { DowntimeStopHandler } from './gateway/handlers/downtime-stop.handler';
import { MeasurementBatchHandler } from './gateway/handlers/measurement-batch.handler';
import { PlaDeclaredHandler } from './gateway/handlers/pla-declared.handler';
import { MqttSubscriberHost } from './host/mqtt-subscriber-host';
import { MqttSubscriberHostJob } from './host/mqtt-subscriber-host.job';
import { MqttAdapter } from './mqtt.adapter';

/**
 * MQTT intake (plan 1.8): the adapter (config, test, discover), the worker-side subscriber host with its clock
 * (active where schedulers run) and the contract 1.0 gateway normalisers, one per message type
 * (`gateway/handlers/`, P3): PLA declarations and downtime stops through the shared event-ingest path of
 * `IntakeEventsModule`; measurement batches to the signals module's sample store; unbound points in the adapter's own
 * table (`gateway/entities/`); codes through the connection's alias table (`gateway/codes/`). Retractions are the
 * intake's `RetractionHandler`. `gateway/monitoring/` records the arrival of every persisted gateway message (the
 * connection view's last message per type) with the intake metrics. Gateway status, the feed monitor and its alerts
 * were removed on 12 Dec 2026. The contract-v1 profile kinds and their normalisers went in P8 8.1c.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([GatewayPointIssue, GatewayFeedArrival]),
    IntakeModule,
    OutboxModule,
    IntakeEventsModule,
    ProductionEventModule,
    SignalsModule,
    GatewayCodesModule,
  ],
  providers: [
    MqttAdapter,
    MqttSubscriberHost,
    MqttSubscriberHostJob,
    PlaDeclaredHandler,
    DowntimeStopHandler,
    MeasurementBatchHandler,
    GatewayArrivals,
  ],
  exports: [MqttAdapter, MqttSubscriberHost, GatewayArrivals],
})
export class MqttAdapterModule {}
