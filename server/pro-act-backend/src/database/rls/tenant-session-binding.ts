import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { getRequestContext } from '../../common/context/request-context';
import { appConfig } from '../../config/app-config';
import { rlsTenantIds, sessionBindingSql } from './rls-tenant-ids';

type Release = (error?: unknown) => void;
interface PgClient {
  query(sql: string): Promise<unknown>;
  on(event: 'error', listener: (error: Error) => void): this;
  removeListener(event: 'error', listener: (error: Error) => void): this;
}
interface ConnectionSource {
  obtainMasterConnection(): Promise<[PgClient, Release]>;
}

const INSTALLED = Symbol('tenantSessionBinding');

/**
 * Binding statement each pooled connection last applied successfully. Role and `app.tenant_ids` are
 * session settings (`set_config(…, false)`, outside any transaction), so a connection checked out again for
 * the same binding needs no statement (perf audit P02: the binding was ~49% of all statements). Nothing
 * else in the app changes them on a pooled connection (other `set_config` calls are transaction-local).
 */
const appliedBinding = new WeakMap<PgClient, string>();

/**
 * Binds every pooled connection to the caller before TypeORM uses it (plan 3.11 step 2): the driver's
 * connection checkout runs, in the async context of the query, `SET ROLE proact_rls_user` + the caller's
 * tenants for a signed-in non-SuperAdmin request, `RESET ROLE` + '' otherwise (one round trip, skipped when
 * the connection already carries exactly that binding), so the row-level-security policies apply to exactly
 * that request. Returns false when already installed.
 */
export function installTenantSessionBinding(dataSource: DataSource): boolean {
  const driver = dataSource.driver as unknown as ConnectionSource &
    Record<symbol, boolean>;
  if (driver[INSTALLED]) return false;
  const obtain = driver.obtainMasterConnection.bind(
    driver,
  ) as ConnectionSource['obtainMasterConnection'];
  driver.obtainMasterConnection = async () => {
    const binding = sessionBindingSql(rlsTenantIds(getRequestContext()));
    const [connection, release] = await obtain();
    // pg-pool has removed its idle listener; TypeORM attaches its listener only after this binding.
    let connectionError: Error | undefined;
    const onError = (error: Error) => {
      connectionError = error;
    };
    connection.on('error', onError);
    const guardedRelease: Release = (error) => {
      try {
        release(error ?? connectionError);
      } finally {
        connection.removeListener('error', onError);
      }
    };
    if (appliedBinding.get(connection) === binding) {
      return [connection, guardedRelease];
    }
    try {
      appliedBinding.delete(connection);
      await connection.query(binding);
      if (connectionError) throw connectionError;
      appliedBinding.set(connection, binding);
    } catch (error) {
      guardedRelease(error);
      throw error;
    }
    return [connection, guardedRelease];
  };
  driver[INSTALLED] = true;
  return true;
}

/**
 * Installs the binding at boot — **on by default** (owner decision 2026-10-10); `DB_RLS_TENANT_BINDING=false`
 * turns it off (diagnosis only). It costs one round trip per connection checkout. The login role must be a
 * superuser or a member of `proact_rls_user`.
 */
@Injectable()
export class TenantSessionBinding implements OnApplicationBootstrap {
  private readonly logger = new Logger(TenantSessionBinding.name);

  constructor(private readonly dataSource: DataSource) {}

  onApplicationBootstrap(): void {
    if (!appConfig().DB_RLS_TENANT_BINDING) return;
    if (installTenantSessionBinding(this.dataSource)) {
      this.logger.log('Row-level security tenant binding is on');
    }
  }
}
