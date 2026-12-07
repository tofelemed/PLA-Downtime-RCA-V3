/**
 * Creates the first SuperAdmin when the users table is empty (replaces public SuperAdmin
 * registration, spec WF05 / plan 0.4 part 2).
 *
 *   npm run db:bootstrap-admin -- --email admin@example.com --password 'S3cret!' \
 *       [--name "Site Admin"] [--org-code demo-org --org-name "Demo Org"] \
 *       [--tenant-code demo-plant --tenant-name "Demo Plant"] [--force]
 *
 * --force allows creating an additional SuperAdmin when users already exist.
 */
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { EntityManager } from 'typeorm';
import { AppDataSource } from '../src/database/data-source';
import { seedPlantPolicyDrafts } from '../src/policies/plant-policy-seeds';

interface Args {
  email: string;
  password: string;
  name: string;
  orgCode: string;
  orgName: string;
  tenantCode: string;
  tenantName: string;
  force: boolean;
}

function parseArgs(argv: string[]): Args {
  const get = (flag: string): string | undefined => {
    const index = argv.indexOf(flag);
    return index >= 0 ? argv[index + 1] : undefined;
  };
  const email = get('--email');
  const password = get('--password');
  if (!email || !password) {
    throw new Error('--email and --password are required');
  }
  if (password.length < 12) {
    throw new Error('--password must be at least 12 characters');
  }
  return {
    email: email.toLowerCase(),
    password,
    name: get('--name') ?? 'Administrator',
    orgCode: get('--org-code') ?? 'default-org',
    orgName: get('--org-name') ?? 'Default Organization',
    tenantCode: get('--tenant-code') ?? 'default-plant',
    tenantName: get('--tenant-name') ?? 'Default Plant',
    force: argv.includes('--force'),
  };
}

async function ensureByCode(
  db: EntityManager,
  table: 'organizations' | 'tenants',
  code: string,
  values: Record<string, unknown>,
): Promise<{ id: string; created: boolean }> {
  const existing = await db.query<Array<{ id: string }>>(
    `SELECT id FROM ${table} WHERE code = $1`,
    [code],
  );
  if (existing.length) {
    return { id: existing[0].id, created: false };
  }
  const row = { id: randomUUID(), code, ...values };
  const columns = Object.keys(row);
  await db.query(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`,
    Object.values(row),
  );
  console.log(`  created ${table} "${code}"`);
  return { id: row.id, created: true };
}

/**
 * The plant by code, else a new one. Week settings have no DB default (Task 1.6): the HDPE week (Saturday
 * start, Thursday–Friday weekend), editable afterwards in Plant settings. A new plant gets draft plant rules
 * that a person signs off (C04, owner N4); a found one keeps its own. The plant and its drafts are written in one
 * transaction, so a failed draft insert never leaves a plant without rules that a rerun would skip.
 */
function ensurePlant(args: Args, organizationId: string): Promise<string> {
  return AppDataSource.transaction(async (manager) => {
    const tenant = await ensureByCode(manager, 'tenants', args.tenantCode, {
      name: args.tenantName,
      organization_id: organizationId,
      week_start: 'saturday',
      weekend_days: [4, 5],
    });
    if (tenant.created) {
      await seedPlantPolicyDrafts(manager, {
        tenantId: tenant.id,
        createdBy: null,
        at: new Date(),
      });
    }
    return tenant.id;
  });
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  await AppDataSource.initialize();
  try {
    const [{ count }] = await AppDataSource.query<Array<{ count: number }>>(
      'SELECT count(*)::int AS count FROM users',
    );
    if (count > 0 && !args.force) {
      throw new Error(
        `users table already has ${count} row(s); pass --force to add another SuperAdmin`,
      );
    }
    const { id: organizationId } = await ensureByCode(
      AppDataSource.manager,
      'organizations',
      args.orgCode,
      { name: args.orgName },
    );
    const tenantId = await ensurePlant(args, organizationId);
    const passwordHash = await bcrypt.hash(
      args.password,
      parseInt(process.env.BCRYPT_ROUNDS || '10', 10),
    );
    const userId = randomUUID();
    await AppDataSource.transaction(async (manager) => {
      await manager.query(
        `INSERT INTO users (id, name, email, password_hash, role, is_active, tenant_id, organization_id)
         VALUES ($1, $2, $3, $4, 'SuperAdmin', true, $5, $6)`,
        [userId, args.name, args.email, passwordHash, tenantId, organizationId],
      );
      await manager.query(
        `INSERT INTO user_scopes (id, tenant_id, user_id, scope_kind, scope_id, role, row_version, created_by, updated_by)
         VALUES ($1, $2, $3, 'tenant', $2, 'SuperAdmin', 1, $3, $3)`,
        [randomUUID(), tenantId, userId],
      );
    });
    console.log(
      `  created SuperAdmin ${args.email} in tenant "${args.tenantCode}"`,
    );
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((error) => {
  console.error(
    'bootstrap-admin failed:',
    error instanceof Error ? error.message : error,
  );
  process.exit(1);
});
