import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { WorkflowPoliciesService } from '../close/workflow-policies.service';
import { enqueueOutbox } from '../common/outbox/outbox-writer';
import { appConfig } from '../config/app-config';
import { WorkReminderPolicy } from '../domain/notifications/work-reminder-policy';
import { isPolicyNotApproved } from '../policies/policy-errors';
import { longStopRows, uncodedBacklogRows } from './downtime-alerts';
import { HolderCache, insertNotifications } from './notification-rows';
import { roleHoldersOf } from './role-holders';
import { NOTIFICATIONS_CREATED } from './sla-escalation-notifier';
import { workItemRows } from './work-item-reminders';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/**
 * Work and downtime reminders of one plant (item 6), in-app only: due / overdue RCA corrective actions
 * (owner, then the case team lead) and tasks (assignee, then the assigner), uncoded stop backlog per unit and
 * production day (operators and production engineers of the unit) and long open stops (production engineering
 * and plant management of the unit). The timings are the plant's approved `work_reminders` rule (decision 26);
 * a plant without one is skipped (owner N4). Idempotent like the SLA notifications:
 * `UQ_user_notifications_user_key` and ON CONFLICT DO NOTHING, so a rerun (or a second worker) adds nothing.
 * New rows publish one realtime hint per plant.
 */
@Injectable()
export class WorkReminderNotifier {
  private readonly logger = new Logger(WorkReminderNotifier.name);
  /** plants already reported as skipped (one debug line per plant and process) */
  private readonly skipped = new Set<string>();

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly policies: WorkflowPoliciesService,
  ) {}

  /** Notifications created for the plant at `asOf`. */
  notify(tenantId: string, asOf: Date): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      const policy = await this.remindersOrSkip(manager, tenantId, asOf);
      if (!policy) return 0;
      const lookbackDays = appConfig().NOTIFY_LOOKBACK_DAYS;
      const holders = new HolderCache((role, unitId) =>
        roleHoldersOf(manager, { tenantId, role, unitId }),
      );
      const timings = {
        leadMs: policy.dueLeadDays * DAY_MS,
        escalateMs: policy.overdueEscalateDays * DAY_MS,
      };
      const work = { tenantId, asOf, lookbackMs: lookbackDays * DAY_MS };
      const alerts = {
        tenantId,
        asOf,
        timings: { ...policy, lookbackDays },
        holders,
      };
      const rows = [
        ...(await workItemRows(
          manager,
          { ...work, kind: 'rca_action' },
          timings,
        )),
        ...(await workItemRows(manager, { ...work, kind: 'task' }, timings)),
        ...(await uncodedBacklogRows(manager, alerts)),
        ...(await longStopRows(manager, alerts)),
      ];
      const created = await insertNotifications(manager, tenantId, rows);
      if (created > 0) {
        await enqueueOutbox(manager, [
          {
            tenantId,
            aggregateType: 'user_notification',
            aggregateId: tenantId,
            type: NOTIFICATIONS_CREATED,
            payload: { tenantId, created },
          },
        ]);
      }
      return created;
    });
  }

  /** The reminder timings in force, or null for a plant without an approved version (skipped, no error loop). */
  private async remindersOrSkip(
    manager: EntityManager,
    tenantId: string,
    asOf: Date,
  ): Promise<WorkReminderPolicy | null> {
    try {
      return (await this.policies.reminders(manager, tenantId, asOf)).policy;
    } catch (error: unknown) {
      if (!isPolicyNotApproved(error)) throw error;
      if (!this.skipped.has(tenantId)) {
        this.skipped.add(tenantId);
        this.logger.debug(
          `plant ${tenantId} skipped: no approved work reminders`,
        );
      }
      return null;
    }
  }
}
