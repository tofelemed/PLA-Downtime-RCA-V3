import {
  Check,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  VersionColumn,
} from 'typeorm';
import {
  CalendarSystem,
  DEFAULT_CALENDAR_SYSTEM,
  DEFAULT_DIGIT_SYSTEM,
  DigitSystem,
} from './tenant-display-settings';
import { WeekStart } from '../domain/calendar/week-start';

@Entity('tenants')
@Check(
  'CHK_tenants_calendar_system',
  `"calendar_system" IN ('gregorian', 'persian')`,
)
@Check('CHK_tenants_digits', `"digits" IN ('latin', 'persian')`)
@Check(
  'CHK_tenants_week_start',
  `"week_start" IN ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')`,
)
@Check(
  'CHK_tenants_weekend_days',
  `"weekend_days" <@ ARRAY[1,2,3,4,5,6,7]::smallint[] AND cardinality("weekend_days") < 7`,
)
export class Tenant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'code', type: 'varchar', length: 255, unique: true })
  code: string;

  @Column({ name: 'name', type: 'varchar', length: 255 })
  name: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({
    name: 'is_active',
    type: 'boolean',
    default: true,
    nullable: false,
  })
  isActive: boolean;

  @Column({ name: 'address', type: 'varchar', length: 500, nullable: true })
  address?: string;

  @Column({
    name: 'contact_person',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  contactPerson?: string;

  @Column({
    name: 'contact_email',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  contactEmail?: string;

  @Column({
    name: 'contact_phone',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  contactPhone?: string;

  @Column({ name: 'timezone', type: 'varchar', length: 100, nullable: true })
  timezone?: string;

  /** Calendar dates are displayed in (display only; storage and exports stay ISO Gregorian). */
  @Column({
    name: 'calendar_system',
    type: 'varchar',
    length: 16,
    default: DEFAULT_CALENDAR_SYSTEM,
  })
  calendarSystem: CalendarSystem;

  /** Digit shapes numbers and dates are displayed with. */
  @Column({
    name: 'digits',
    type: 'varchar',
    length: 8,
    default: DEFAULT_DIGIT_SYSTEM,
  })
  digits: DigitSystem;

  /** First day of the reporting week, any weekday (DT-10; Monday = ISO weeks, Saturday for Iranian plants). */
  @Column({
    name: 'week_start',
    type: 'varchar',
    length: 16,
    default: 'monday',
  })
  weekStart: WeekStart;

  /**
   * ISO weekdays that are not working days (1 = Monday … 7 = Sunday), read by reports and month close (owner #7,
   * A19). The `{6,7}` DB default is temporary: Task 1.6 makes it required at plant creation and drops it.
   */
  @Column({
    name: 'weekend_days',
    type: 'smallint',
    array: true,
    default: () => "'{6,7}'",
  })
  weekendDays: number[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  /** optimistic concurrency of admin edits (`If-Match` on `PATCH /v2/...`) */
  @VersionColumn({ name: 'row_version', default: 1 })
  rowVersion: number;
}
