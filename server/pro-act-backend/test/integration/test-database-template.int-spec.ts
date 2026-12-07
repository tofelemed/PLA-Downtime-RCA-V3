import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { DataSourceOptions } from 'typeorm';
import { IntegrationHarness } from './harness';
import {
  migrationFiles,
  migrationFingerprint,
} from './support/migration-fingerprint';
import {
  columnsHolding,
  copyTemplate,
  readTemplateMarker,
  TemplateMarker,
  templateFor,
  TemplateSpec,
} from './support/template-database';

type PostgresOptions = Extract<DataSourceOptions, { type: 'postgres' }>;

/**
 * Each integration file starts on a copy of a template database migrated once per migration set (named
 * after a fingerprint of the migration files and their relative imports). The copy must be
 * indistinguishable from a from-scratch build: every migration applied, the same tables, no drift
 * against the entities, and its own name wherever a migration wrote `current_database()`.
 */
describe('integration database copied from the migrated template', () => {
  const harness = new IntegrationHarness();
  const options = (): PostgresOptions =>
    harness.dataSource.options as PostgresOptions;
  let template: TemplateSpec;
  let migrationCount: number;
  let copyTables: string[];
  let resetSchema: jest.SpyInstance;

  const marker = async (): Promise<TemplateMarker | null> =>
    readTemplateMarker(harness.dataSource, template.name);
  const currentDatabase = async (): Promise<string> => {
    const [row] = await harness.dataSource.query<Array<{ name: string }>>(
      'SELECT current_database() AS name',
    );
    return row.name;
  };

  beforeAll(async () => {
    resetSchema = jest.spyOn(harness, 'resetSchema');
    await harness.start();
    template = templateFor(options());
    migrationCount = migrationFiles(options().migrations).length;
    copyTables = await harness.tableNames();
  });

  afterAll(() => harness.stop());

  it('copies a ready template instead of resetting the schema', async () => {
    expect(resetSchema).not.toHaveBeenCalled();
    expect(await currentDatabase()).toBe(harness.database);
    expect(await marker()).toMatchObject({
      ready: true,
      fingerprint: template.fingerprint,
      migrations: migrationCount,
    });
  });

  it('has every migration file applied and no drift against the entities', async () => {
    expect(migrationCount).toBeGreaterThan(0);
    expect(await harness.executedMigrationCount()).toBe(migrationCount);
    expect(copyTables.length).toBe(harness.dataSource.entityMetadatas.length);
    expect(await harness.pendingSchemaChanges()).toEqual([]);
  });

  it("holds its own name where a migration wrote current_database(), never the template's", async () => {
    const own = await currentDatabase();
    const recorded = (await marker())?.databaseNameColumns ?? [];

    expect(
      await harness.dataSource.query(
        'SELECT DISTINCT "database" FROM typeorm_metadata',
      ),
    ).toEqual([{ database: own }]);
    expect(recorded).toContainEqual({
      table: 'typeorm_metadata',
      column: 'database',
    });
    expect(await columnsHolding(harness.dataSource, template.name)).toEqual([]);
    expect(await columnsHolding(harness.dataSource, own)).toEqual(recorded);
  });

  it('migration_reports, where the migration set keeps it, names the copy', async () => {
    // RcaChildIntegrity writes current_database() here; DropV1LegacyTables drops the table later on
    const [{ present }] = await harness.dataSource.query<
      Array<{ present: boolean }>
    >(`SELECT to_regclass('public.migration_reports') IS NOT NULL AS present`);
    const names = present
      ? await harness.dataSource.query<Array<{ name: string }>>(
          'SELECT DISTINCT database_name AS name FROM migration_reports',
        )
      : [];

    expect(names).toEqual(present ? [{ name: await currentDatabase() }] : []);
  });

  it('a second start() gives a fresh, empty copy without rebuilding the template', async () => {
    const before = await marker();
    const organization = randomUUID();
    await harness.dataSource.query(
      `INSERT INTO organizations (id, code, name, is_active) VALUES ($1, 'TPL-1', 'Org', true)`,
      [organization],
    );

    await harness.start();

    expect(await marker()).toEqual(before);
    expect(
      await harness.dataSource.query(
        'SELECT id FROM organizations WHERE id = $1',
        [organization],
      ),
    ).toEqual([]);
    expect(await harness.executedMigrationCount()).toBe(migrationCount);
    expect(resetSchema).not.toHaveBeenCalled();
  });

  it('a start() whose suite has stopped copies nothing over the database', async () => {
    const organization = randomUUID();
    await harness.dataSource.query(
      `INSERT INTO organizations (id, code, name, is_active) VALUES ($1, 'TPL-2', 'Org', true)`,
      [organization],
    );

    await expect(
      copyTemplate(template, harness.database, () => false),
    ).rejects.toThrow('the suite stopped');

    expect(
      await harness.dataSource.query(
        'SELECT id FROM organizations WHERE id = $1',
        [organization],
      ),
    ).toEqual([{ id: organization }]);
  });

  it('TEST_DB_TEMPLATE=off rebuilds from scratch through resetSchema() and gives the same schema', async () => {
    const previous = process.env.TEST_DB_TEMPLATE;
    process.env.TEST_DB_TEMPLATE = 'off';
    try {
      await harness.start();
    } finally {
      if (previous === undefined) delete process.env.TEST_DB_TEMPLATE;
      else process.env.TEST_DB_TEMPLATE = previous;
    }

    expect(resetSchema).toHaveBeenCalledTimes(1);
    expect(await harness.executedMigrationCount()).toBe(migrationCount);
    expect(await harness.tableNames()).toEqual(copyTables);
  });
});

/** Fake migrations in a temporary folder: two migrations, a helper imported over two levels, noise. */
const FAKE_FILES: ReadonlyArray<[string, string]> = [
  [
    'migrations/1000-First.ts',
    "import {\n  helper,\n} from '../helper';\nexport class First1000 {}\n",
  ],
  ['migrations/2000-Second.ts', 'export class Second2000 {}\n'],
  ['migrations/notes.md', 'not a migration\n'],
  ['helper.ts', "export { deep as helper } from './nested/deep';\n"],
  ['nested/deep.ts', 'export const deep = 1;\n'],
  ['unrelated.ts', 'export const unrelated = 1;\n'],
];

function writeInto(folder: string, file: string, content: string): void {
  mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
  writeFileSync(path.join(folder, file), content);
}

function fakeMigrations(): string {
  const folder = mkdtempSync(path.join(tmpdir(), 'proact-fp-'));
  for (const [file, content] of FAKE_FILES) writeInto(folder, file, content);
  return folder;
}

describe('migration fingerprint', () => {
  let root: string;

  const write = (file: string, content: string): void =>
    writeInto(root, file, content);
  const fingerprint = (folder = root): string =>
    migrationFingerprint([
      `${folder.replace(/\\/g, '/')}/migrations/*{.ts,.js}`,
    ]);

  beforeEach(() => {
    root = fakeMigrations();
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('is 12 hex characters and stable for the same files, wherever they live', () => {
    const other = fakeMigrations();
    try {
      expect(fingerprint()).toMatch(/^[0-9a-f]{12}$/);
      expect(fingerprint()).toBe(fingerprint());
      expect(fingerprint(other)).toBe(fingerprint());
    } finally {
      rmSync(other, { recursive: true, force: true });
    }
  });

  it("changes when a migration's content changes", () => {
    const before = fingerprint();
    write('migrations/2000-Second.ts', 'export class Second2000 { x = 1; }\n');

    expect(fingerprint()).not.toBe(before);
  });

  it('changes when a migration is added', () => {
    const before = fingerprint();
    write('migrations/3000-Third.ts', 'export class Third3000 {}\n');

    expect(fingerprint()).not.toBe(before);
  });

  it('changes when a relatively imported helper changes, at any depth', () => {
    const before = fingerprint();
    write(
      'helper.ts',
      "export { deep as helper } from './nested/deep';\n// x\n",
    );
    const afterHelper = fingerprint();
    write('nested/deep.ts', 'export const deep = 2;\n');

    expect(afterHelper).not.toBe(before);
    expect(fingerprint()).not.toBe(afterHelper);
  });

  it('ignores files the migrations neither are nor import', () => {
    const before = fingerprint();
    write('unrelated.ts', 'export const unrelated = 2;\n');
    write('migrations/notes.md', 'still not a migration\n');

    expect(fingerprint()).toBe(before);
  });
});
