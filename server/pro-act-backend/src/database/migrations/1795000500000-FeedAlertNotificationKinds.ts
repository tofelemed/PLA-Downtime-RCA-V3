import { MigrationInterface, QueryRunner } from 'typeorm';

const TABLE = 'user_notifications';
const CHECK = 'CHK_user_notifications_kind';
const PREVIOUS_KINDS =
  `'sla_reminder', 'sla_escalation', 'source_fallback', 'rca_action_due', 'rca_action_overdue', ` +
  `'task_due', 'task_overdue', 'uncoded_backlog', 'long_open_stop'`;
const NEW_KINDS = `'feed_gateway_offline', 'feed_pla_missing', 'feed_pla_unconfirmed'`;

/**
 * P3 3.7 (I15, gateway feed monitoring): `user_notifications.kind` also takes the three feed alerts of an MQTT gateway
 * connection: the gateway went offline, a shift's PLA declaration is missing, a declaration stays DETECTED past its
 * confirmation due time. `down` deletes the notifications of those kinds, then restores the previous check.
 */
export class FeedAlertNotificationKinds1795000500000
  implements MigrationInterface
{
  name = 'FeedAlertNotificationKinds1795000500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" DROP CONSTRAINT "${CHECK}"`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD CONSTRAINT "${CHECK}" CHECK ("kind" IN (${PREVIOUS_KINDS}, ${NEW_KINDS}))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "${TABLE}" WHERE "kind" IN (${NEW_KINDS})`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" DROP CONSTRAINT "${CHECK}"`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD CONSTRAINT "${CHECK}" CHECK ("kind" IN (${PREVIOUS_KINDS}))`,
    );
  }
}
