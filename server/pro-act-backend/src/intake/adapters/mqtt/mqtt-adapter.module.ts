import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OutboxModule } from '../../../common/outbox/outbox.module';
import { ProductionEventModule } from '../../../production-event/production-event.module';
import { IntakeEventsModule } from '../../events/intake-events.module';
import { IntakeModule } from '../../intake.module';
import { GatewayCodesModule } from './gateway/codes/gateway-codes.module';
import { GatewayFeedArrival } from './gateway/entities/gateway-feed-arrival.entity';
import { GatewayArrivals } from './gateway/monitoring/gateway-arrivals';
import { DowntimeStopHandler } from './gateway/handlers/downtime-stop.handler';
import { PlaDeclaredHandler } from './gateway/handlers/pla-declared.handler';
import { MqttSubscriberHost } from './host/mqtt-subscriber-host';
import { MqttSubscriberHostJob } from './host/mqtt-subscriber-host.job';
import { MqttAdapter } from './mqtt.adapter';

/**
 * MQTT intake (plan 1.8): the adapter (config, test, discover), the worker-side subscriber host with its clock
 * (active where schedulers run) and the gateway normalisers, one per message type (`gateway/handlers/`): PLA
 * declarations and downtime stops through the shared event-ingest path of `IntakeEventsModule`; codes through
 * `gateway/codes/`. Retractions are the intake's `RetractionHandler`. `gateway/monitoring/` records the arrival of
 * every persisted gateway message (the connection view's last message per type) with the intake metrics. Gateway
 * status, the feed monitor and its alerts, measurement batches and their point issues were removed on 12 Dec 2026.
 * The contract-v1 profile kinds and their normalisers went in P8 8.1c.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([GatewayFeedArrival]),
    IntakeModule,
    OutboxModule,
    IntakeEventsModule,
    ProductionEventModule,
    GatewayCodesModule,
  ],
  providers: [
    MqttAdapter,
    MqttSubscriberHost,
    MqttSubscriberHostJob,
    PlaDeclaredHandler,
    DowntimeStopHandler,
    GatewayArrivals,
  ],
  exports: [MqttAdapter, MqttSubscriberHost, GatewayArrivals],
})
export class MqttAdapterModule {}
