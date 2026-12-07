import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { TenantScopedEntity } from '../../../../../common/entities/tenant-scoped.entity';
import { IntegrationConnection } from '../../../../entities/integration-connection.entity';
import type { CodeField } from './alias-map';

/**
 * One alias of a connection (06 §4.2, migration MqttCodeAliases): the plant's code (`target_code`) for a unit,
 * equipment, reason, shift or product code the gateway sends (`source_code`). Applied before every code look-up of
 * the connection's messages; one alias per field and source code, ignoring case (the expression index, which also
 * serves the per-connection reads). Deleted with its connection.
 */
@Entity('mqtt_code_aliases')
@Index('UQ_mqtt_code_aliases_source', { synchronize: false })
@Check(
  'CHK_mqtt_code_aliases_field',
  `"field" IN ('unit', 'equipment', 'reason', 'shift', 'product')`,
)
export class CodeAlias extends TenantScopedEntity {
  @Column({ name: 'connection_id', type: 'uuid' })
  connectionId: string;

  @ManyToOne(() => IntegrationConnection, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'connection_id',
    foreignKeyConstraintName: 'FK_mqtt_code_aliases_connection',
  })
  connection?: IntegrationConnection;

  @Column({ name: 'field', type: 'varchar', length: 16 })
  field: CodeField;

  @Column({ name: 'source_code', type: 'varchar', length: 64 })
  sourceCode: string;

  @Column({ name: 'target_code', type: 'varchar', length: 64 })
  targetCode: string;
}
