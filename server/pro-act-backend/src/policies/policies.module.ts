import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { PolicyDecisionsService } from './policy-decisions.service';
import { PolicyDraftsService } from './policy-drafts.service';
import { PolicyVersionsQueryService } from './policy-versions-query.service';

/** The generic maker-checker of plant rules (D-P6-1): drafts, decisions and reads of `accounting_policies` versions. */
@Module({
  imports: [TypeOrmModule.forFeature([AccountingPolicy])],
  providers: [
    PolicyDraftsService,
    PolicyDecisionsService,
    PolicyVersionsQueryService,
  ],
  exports: [
    PolicyDraftsService,
    PolicyDecisionsService,
    PolicyVersionsQueryService,
  ],
})
export class PoliciesModule {}
