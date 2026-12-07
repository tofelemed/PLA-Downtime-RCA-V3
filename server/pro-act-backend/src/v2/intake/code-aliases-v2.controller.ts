import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { CodeAliasesService } from '../../intake/adapters/mqtt/gateway/codes/code-aliases.service';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { CreateCodeAliasV2Dto } from './code-alias-v2.dto';
import {
  CodeAliasListV2View,
  CodeAliasV2View,
  toCodeAliasView,
} from './code-alias-v2.view';
import { INTEGRATION_WRITERS } from './intake-roles';

/** The alias table of an MQTT connection (P3 3.4, 06 §4.2): the plant's codes for the codes its gateway sends. */
@ApiTags('v2 · Connections')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'connections/:id/code-aliases', version: '2' })
export class CodeAliasesV2Controller {
  constructor(private readonly aliases: CodeAliasesService) {}

  @Get()
  @ApiOperation({
    summary: 'The aliases of a connection',
    description:
      'Any member of the tenant. Ordered by field and source code. A foreign connection is 404.',
  })
  @ApiOkResponse({ type: CodeAliasListV2View })
  async list(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CodeAliasListV2View> {
    const rows = await this.aliases.list(ctx, id);
    return { items: rows.map(toCodeAliasView) };
  }

  @Post()
  @Roles(...INTEGRATION_WRITERS)
  @ApiOperation({
    summary: 'Bind a code the gateway sends to a code of the plant',
    description:
      'Applied to every later message of the connection, and to a replay of a quarantined one (bind EXT1 → ' +
      'Extruder1, then replay the unknown_unit item). 422 ALIAS_CONNECTION_NOT_GATEWAY when the connection is ' +
      'not a gateway connection; 422 ALIAS_TARGET_UNKNOWN when the target is not a unit, ' +
      'asset, reason or product code of the plant (a shift name is not checked); 409 ALIAS_EXISTS when the ' +
      'connection already aliases that field and source code (ignoring case).',
  })
  @ApiCreatedResponse({ type: CodeAliasV2View })
  async create(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: CreateCodeAliasV2Dto,
  ): Promise<CodeAliasV2View> {
    return toCodeAliasView(await this.aliases.create(ctx, id, body));
  }

  @Delete(':aliasId')
  @Roles(...INTEGRATION_WRITERS)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove an alias',
    description:
      'Later messages are looked up as sent. Events already stored keep their codes. Another id is 404.',
  })
  remove(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('aliasId', new ParseUUIDPipe()) aliasId: string,
  ): Promise<void> {
    return this.aliases.remove(ctx, id, aliasId);
  }
}
