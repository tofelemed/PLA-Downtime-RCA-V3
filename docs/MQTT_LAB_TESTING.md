# MQTT lab testing

This page described the contract v1 lab path: the publisher simulator `npm run mqtt:sim`, the interval-event
and measurement JSON profiles, attribute mappings and `source_mappings` placement. P8 8.1c removed contract v1
and the simulator, so those steps no longer work. The page's history is in git.

The current lab path is the contract 1.0 gateway feed (`docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`):

1. **Broker.** Use the Compose `mqtt` service. Its listeners, dev users and CA are in `docs/DOCKER.md`, section
   "Broker users and TLS (dev only)".
2. **Connection, codes and signals.** Run the demo seeder. It creates one gateway-profile connection, the codes
   its stops name and the two measurement signals, through the v2 API. It stores demo data only, never product
   defaults. To see what it would create without writing anything, add `--dry-run`.

   ```bash
   cd server/pro-act-backend
   npm run db:seed-demo-mqtt -- --demo-plant --dry-run
   npm run db:seed-demo-mqtt -- --tenant <uuid>
   ```

   Instead of the seeder, you can use the Integration console: `/connectivity`, then New connection.
3. **Publish.** Write the gateway messages to a JSON file and publish it with
   `scripts/mqtt/publish-gateway.ts`. The file is `[{ "topic", "payload", "retain" }]`, published in order at
   QoS 1. The broker password comes from the environment variable `MQTT_SIM_PASSWORD`:

   ```bash
   npx ts-node -T scripts/mqtt/publish-gateway.ts messages.json --url mqtt://localhost:1885 --username proact-sim
   ```

   Alternatively, `npm run db:seed-demo-showcase -- --demo-plant --only integration` publishes a feed snapshot to
   the seeded connection.
4. **Watch the results.** The connection's Subscription and Quarantine tabs in `/connectivity` show what arrived.
   The ingestion jobs, production events and signal previews show the same results through the v2 API.
