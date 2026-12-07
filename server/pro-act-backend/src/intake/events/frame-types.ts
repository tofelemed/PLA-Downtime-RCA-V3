import { MappingDiagnostic } from '../../attribute-mapping/attribute-conversion';
import { MappingProfile } from '../../attribute-mapping/attribute-mapping.service';
import {
  ResolvedMapping,
  TenantMappingResolver,
} from '../../source-mapping/source-mapping.service';

/** The fields of a PI event frame the bridge reads. */
export interface PiEventFrame {
  WebId: string;
  Name?: string | null;
  TemplateName?: string | null;
  StartTime: string;
  EndTime?: string | null;
  Path?: string | null;
  PrimaryReferencedElement?: {
    WebId?: string | null;
    Path?: string | null;
  } | null;
  /** referenced elements beyond the primary one, when PI supplies them */
  RefElementWebIds?: string[] | null;
  /** ancestors of the primary element (closest first), added by the adapter (plan 1.6) */
  AncestorElementWebIds?: string[] | null;
  /** the source's own version marker of this frame (MQTT `revision`); PI frames use the end time */
  SourceRevision?: string | null;
}

/**
 * Everything loaded once per pull: the tenant, its mapping profile and its mapping resolver.
 * `sourceSystem` names the connector the frames come from (`production_events.source`); PI unless the
 * caller says otherwise (MQTT reuses this path, plan 1.8).
 */
export interface FrameContext {
  tenantId: string;
  organizationId?: string;
  profile: MappingProfile;
  /** placement of the frame (source mappings; the MQTT downtime feed adds unit / equipment codes) */
  resolver: Pick<TenantMappingResolver, 'resolve'>;
  sourceSystem?: 'PI' | 'MQTT';
}

export type FrameOutcome = 'created' | 'updated' | 'unchanged' | 'unmapped';

export interface FrameResult {
  outcome: FrameOutcome;
  diagnostics: MappingDiagnostic[];
  /** the production event the frame created or revised (absent when unmapped) */
  eventId?: string;
  /** why an unmapped frame could not be placed, with the ambiguity candidates */
  placement?: Exclude<ResolvedMapping, { status: 'mapped' }>;
  /** an unmapped frame whose template no mapping names: no event type, so no event (D13) */
  reason?: 'unknown_template';
  /** the template of an `unknown_template` frame, as delivered */
  templateName?: string;
}
