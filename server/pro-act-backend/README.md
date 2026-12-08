# Traverse Forge backend

NestJS 11 API and worker for Traverse Forge: production loss accounting, downtime analytics and RCA, on PostgreSQL 15 through TypeORM 0.3, with the MQTT gateway as the only OT source. API on `:4004` under `/api` (Swagger at `/api`, health `GET /api/health`); one folder per feature under `src/`.

```
npm ci --legacy-peer-deps
npm run start:dev           # API and worker (PROCESS_ROLE=api|worker|all, default all)
npm run start:worker:dev    # worker only (health on :4005)
npm run build
npm run lint
npx tsc --noEmit -p tsconfig.json
npm test                    # Jest unit specs
npm run db:seed-demo-users
```

- Project rules, commands and the test-database rules: `../../CLAUDE.md`.
- Schema changes are migrations only (`synchronize` is off): `src/database/MIGRATIONS.md`.
- Regression baseline before and after a phase: `scripts/foundation/BASELINE_RUNBOOK.md`.
- Business rules: `../../docs/PROACT_APPLICATION_GUIDE.md`; MQTT payloads: `../../docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`.
