import {
  applyCodeDefaults,
  CodeDrivenAxis,
} from '../../code-library/classification-basis';
import { CodeDefaultsService } from '../../code-library/code-defaults.service';
import {
  OeeComponent,
  ScheduleClass,
} from '../../domain/events/event-classification';
import { prepareCreate } from '../../production-event/event-write-model';
import { ProductionEvent } from '../../production-event/production-event.entity';
import { RuleClassificationService } from '../../rules/rule-classification.service';
import { MANUAL_SOURCE, writeInput } from './event-write-columns';
import {
  CreateProductionEventV2Dto,
  ProductionEventV2EditableDto,
} from './production-event-v2-write.dto';

/** A write body with the classification its reason code or rules filled, and the columns they bring. */
export interface Coded<T> {
  dto: T;
  columns: Partial<ProductionEvent>;
}

/**
 * Plan 1.3 step 5: a reason code brings its classification defaults (the `code_mapping_rules` version
 * in force at the event start, else the code's default columns). Values the caller sent win and are
 * flagged as overrides in `classification_basis`.
 */
export async function withCodeDefaults<T extends ProductionEventV2EditableDto>(
  codeDefaults: CodeDefaultsService,
  tenantId: string,
  dto: T,
  at: Date,
): Promise<Coded<T>> {
  if (!dto.reasonCodeId) return { dto, columns: {} };
  const defaults = await codeDefaults.defaultsFor(
    tenantId,
    dto.reasonCodeId,
    at,
  );
  const { values, basis } = applyCodeDefaults(defaults, {
    scheduleClass: dto.scheduleClass,
    oeeComponent: dto.oeeComponent,
  });
  const columns: Partial<ProductionEvent> = {
    classificationBasis: Object.keys(basis).length > 0 ? basis : null,
  };
  if (values.impactCodeId) columns.impactCodeId = values.impactCodeId;
  return {
    dto: {
      ...dto,
      scheduleClass:
        dto.scheduleClass ??
        (values.scheduleClass as ScheduleClass | undefined),
      oeeComponent:
        dto.oeeComponent ?? (values.oeeComponent as OeeComponent | undefined),
    },
    columns,
  };
}

/**
 * Plan 3.8: active `coding_default` rules fill the axes the user and the reason code left open
 * (schedule class, OEE component, cost code); each filled axis records its rule version.
 */
export async function withRuleDefaults(
  ruleDefaults: RuleClassificationService,
  tenantId: string,
  dto: CreateProductionEventV2Dto,
  coded: Coded<CreateProductionEventV2Dto>,
): Promise<Coded<CreateProductionEventV2Dto>> {
  const draft = prepareCreate({
    ...writeInput(coded.dto),
    eventType: dto.eventType,
    source: MANUAL_SOURCE,
  });
  const open = new Set<CodeDrivenAxis>();
  if (coded.dto.scheduleClass === undefined) open.add('scheduleClass');
  if (coded.dto.oeeComponent === undefined) open.add('oeeComponent');
  if (!coded.columns.impactCodeId) open.add('impactCodeId');
  const ruled = await ruleDefaults.fillOpenAxes(
    tenantId,
    {
      ...draft,
      eventType: dto.eventType,
      source: MANUAL_SOURCE,
      reasonCodeId: dto.reasonCodeId,
      impactCodeId: coded.columns.impactCodeId,
      unitId: dto.unitId,
      assetId: dto.assetId,
    },
    open,
  );
  const { scheduleClass, oeeComponent, impactCodeId } = ruled.values;
  if (!scheduleClass && !oeeComponent && !impactCodeId) return coded;
  return {
    dto: {
      ...coded.dto,
      scheduleClass:
        (scheduleClass as ScheduleClass | undefined) ?? coded.dto.scheduleClass,
      oeeComponent:
        (oeeComponent as OeeComponent | undefined) ?? coded.dto.oeeComponent,
    },
    columns: {
      ...coded.columns,
      ...(impactCodeId ? { impactCodeId } : {}),
      classificationBasis: {
        ...(coded.columns.classificationBasis ?? {}),
        ...ruled.basis,
      },
    },
  };
}
