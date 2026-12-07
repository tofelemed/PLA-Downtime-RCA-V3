import { Injectable } from '@nestjs/common';
import { MappingDiagnostic } from '../../attribute-mapping/attribute-conversion';
import { mapAttributes } from '../../attribute-mapping/attribute-mapper';
import { NO_TEMPLATE_KEY } from '../../attribute-mapping/event-field-catalog';
import { normalizeFrame } from '../../integration/pi/pi-frame-shape';
import { piEndTime, piEndTimeIso } from '../../integration/pi/pi-time';
import { EventFacts } from '../../production-event/revisions/event-facts';
import { EventIngestService } from './event-ingest.service';
import { FrameContext, FrameResult, PiEventFrame } from './frame-types';
import { MasterDataCodeResolverService } from './master-data-code-resolver.service';
import { SourceEventContext } from './source-event';

/** One frame after typed attribute mapping and code resolution, before it is placed. */
interface MappedFrame {
  templateName: string;
  eventType: string;
  start: Date;
  end: Date | null;
  dto: Record<string, unknown>;
  facts: EventFacts;
  diagnostics: MappingDiagnostic[];
}

/**
 * Event frame (PI frame or MQTT interval event) → production event (plan 1.3): typed attribute mapping
 * over the field catalog (ING04), exact code resolution, deterministic hierarchy mapping (ING03; an
 * unmapped or ambiguous frame returns its placement and candidates, which the intake handler
 * quarantines; a template no mapping names returns `unknown_template`, quarantined too, D13), then
 * `EventIngestService.storeEvent` (create with classification defaults, or source revision of a known
 * event, plan 1.2).
 */
@Injectable()
export class FrameIngestService {
  /** One source event context per frame context, so the coding rules load once per pull or message. */
  private readonly eventContexts = new WeakMap<
    FrameContext,
    SourceEventContext
  >();

  constructor(
    private readonly codes: MasterDataCodeResolverService,
    private readonly events: EventIngestService,
  ) {}

  async ingest(
    context: FrameContext,
    delivered: PiEventFrame,
    attributes: Readonly<Record<string, unknown>>,
  ): Promise<FrameResult> {
    // frames retained before the primary element was read from `Links` are placed the same way on replay
    const frame = normalizeFrame(delivered);
    const templateName = frame.TemplateName || NO_TEMPLATE_KEY;
    const eventType = context.profile.eventTypeOf(templateName);
    // D13: a template no mapping names is quarantined, never a full-stop loss by default
    if (eventType === null) {
      return {
        outcome: 'unmapped',
        reason: 'unknown_template',
        templateName,
        diagnostics: [],
      };
    }
    return this.ingestTyped(context, frame, attributes, eventType);
  }

  /** A frame of a known template: typed mapping, placement, then create or source revision. */
  private async ingestTyped(
    context: FrameContext,
    frame: PiEventFrame,
    attributes: Readonly<Record<string, unknown>>,
    eventType: string,
  ): Promise<FrameResult> {
    const mapped = await this.mapFrame(context, frame, attributes, eventType);
    const placement = context.resolver.resolve({
      sourceId: frame.PrimaryReferencedElement?.WebId || frame.WebId,
      sourcePath: frame.PrimaryReferencedElement?.Path || frame.Path,
      afElementWebIds: elementWebIds(frame),
    });
    if (placement.status !== 'mapped') {
      return {
        outcome: 'unmapped',
        diagnostics: mapped.diagnostics,
        placement,
      };
    }
    const dto = await this.placedDto(context, mapped, placement);
    const facts: EventFacts = {
      ...mapped.facts,
      mappingDiagnostics: mapped.diagnostics,
    };
    const stored = await this.events.storeEvent(
      this.eventContextOf(context),
      dto,
      facts,
      {
        end: mapped.end,
        sourceRevision: frame.SourceRevision ?? null,
        identity: null,
      },
    );
    return { ...stored, diagnostics: mapped.diagnostics };
  }

  /** The mapped columns on the placed unit / asset, with the plan in force at the frame start. */
  private async placedDto(
    context: FrameContext,
    mapped: MappedFrame,
    placement: { unitId: string; assetId: string | null },
  ): Promise<Record<string, unknown>> {
    return {
      ...mapped.dto,
      unitId: placement.unitId,
      assetId: placement.assetId ?? undefined,
      planId: await this.events.planIdFor(
        context.tenantId,
        placement.unitId,
        mapped.eventType,
        mapped.start,
      ),
    };
  }

  private async mapFrame(
    context: FrameContext,
    frame: PiEventFrame,
    attributes: Readonly<Record<string, unknown>>,
    eventType: string,
  ): Promise<MappedFrame> {
    const templateName = frame.TemplateName || NO_TEMPLATE_KEY;
    const start = new Date(frame.StartTime);
    // PI03: the open-frame sentinel is "still open", never an end time
    const end = piEndTime(frame.EndTime);
    const typed = mapAttributes(
      context.profile.rulesFor(templateName),
      attributes,
      { start, end },
    );
    const codes = await this.codes.resolveFacts(
      context.tenantId,
      typed.facts,
      start,
    );
    const dto: Record<string, unknown> = {
      ...frameColumns(context, frame, eventType),
      ...typed.columns,
      ...codes.ids,
      description:
        typed.columns.description ??
        frame.Name ??
        `Event from ${sourceSystemOf(context)}`,
    };
    return {
      templateName,
      eventType,
      start,
      end,
      dto,
      facts: typed.facts,
      diagnostics: [...typed.diagnostics, ...codes.diagnostics],
    };
  }

  private eventContextOf(context: FrameContext): SourceEventContext {
    const known = this.eventContexts.get(context);
    if (known) return known;
    const made: SourceEventContext = {
      tenantId: context.tenantId,
      organizationId: context.organizationId,
      sourceSystem: sourceSystemOf(context),
      connectionId: null,
    };
    this.eventContexts.set(context, made);
    return made;
  }
}

/** Columns every source event carries, from the frame itself. */
function frameColumns(
  context: FrameContext,
  frame: PiEventFrame,
  eventType: string,
): Record<string, unknown> {
  return {
    tenantId: context.tenantId,
    organizationId: context.organizationId,
    eventId: frame.WebId,
    eventType,
    source: sourceSystemOf(context),
    startTime: new Date(frame.StartTime).toISOString(),
    endTime: piEndTimeIso(frame.EndTime) ?? undefined,
  };
}

function sourceSystemOf(context: FrameContext): 'PI' | 'MQTT' {
  return context.sourceSystem ?? 'PI';
}

/** The PI element first, then further referenced elements, then the primary's ancestors. */
function elementWebIds(frame: PiEventFrame): string[] {
  const primary = frame.PrimaryReferencedElement?.WebId;
  return [
    ...(primary ? [primary] : []),
    ...(frame.RefElementWebIds ?? []),
    ...(frame.AncestorElementWebIds ?? []),
  ];
}
