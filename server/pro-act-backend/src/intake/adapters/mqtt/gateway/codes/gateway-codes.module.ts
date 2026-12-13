import { Module } from '@nestjs/common';
import { IntakeEventsModule } from '../../../../events/intake-events.module';
import { GatewayCodeResolver } from './gateway-code-resolver.service';

/**
 * The gateway's code look-ups: the resolver the gateway handlers find the plant's units, assets, products and the
 * code library entries with (by the codes OT sends, no aliases since 12 Dec 2026).
 */
@Module({
  imports: [IntakeEventsModule],
  providers: [GatewayCodeResolver],
  exports: [GatewayCodeResolver],
})
export class GatewayCodesModule {}
