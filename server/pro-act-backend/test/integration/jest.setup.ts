// Integration hooks and tests can take minutes on a loaded machine, far beyond Jest's 5 s default: the first
// file of a migration set builds the template database (every migration once), TEST_DB_TEMPLATE=off rebuilds
// the schema in every file, and the *-migration specs revert and re-run migrations.
jest.setTimeout(300_000);
