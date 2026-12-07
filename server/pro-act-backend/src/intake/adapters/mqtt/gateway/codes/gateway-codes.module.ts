import { Module } from '@nestjs/common';
import { IntakeEventsModule } from '../../../../events/intake-events.module';
import { CodeAliasesModule } from './code-aliases.module';
import { GatewayCodeResolver } from './gateway-code-resolver.service';

/**
 * The gateway's code mapping (P3 3.4, 06 §4.2): the resolver the gateway handlers look codes up with — the
 * connection's aliases first, then the plant's units, assets, products and the code library.
 */
@Module({
  imports: [CodeAliasesModule, IntakeEventsModule],
  providers: [GatewayCodeResolver],
  exports: [GatewayCodeResolver],
})
export class GatewayCodesModule {}
