import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IntakeModule } from '../../../../intake.module';
import { CodeAlias } from './code-alias.entity';
import { CodeAliasesService } from './code-aliases.service';

/**
 * The alias table of each MQTT connection (P3 3.4, 06 §4.2): read by the gateway's code resolver, written through
 * the v2 alias routes.
 */
@Module({
  imports: [TypeOrmModule.forFeature([CodeAlias]), IntakeModule],
  providers: [CodeAliasesService],
  exports: [CodeAliasesService],
})
export class CodeAliasesModule {}
