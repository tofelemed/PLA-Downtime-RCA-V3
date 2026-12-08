// Multi-process API check (owner decision 8 Dec 2026): every Socket.IO client receives every realtime
// event, whichever API process it is connected to and whichever process served the write.
//
//   FORGE_EMAIL=admin@hdpe-train.mpc FORGE_PASSWORD=... FORGE_TENANT_ID=<plant id> \
//     node scripts/realtime-two-process-check.mjs
//
// Clients on the scoped `/realtime` namespace (the one the SPA uses):
//   nginx     through the frontend's nginx (FORGE_URL, default http://localhost:8070), sticky per address
//   api-1     straight to the first API process (API_1_URL, default http://localhost:4004)
//   api-2     straight to the second API process (API_2_URL, default http://127.0.0.1:4024, published on
//             loopback only by docker-compose.yml)
// A single host always lands on the same process through nginx (the realtime upstream hashes the client
// address), so the two direct clients make sure both processes have a listener.
//
// The trigger is WRITES (default 4) PUT /api/v2/branding requests through nginx, which REST balances
// least_conn over both processes. Each write stores the current branding unchanged and announces
// BrandingChanged to every plant through the outbox. That is a real write: super administrator only, run
// it on the dev stack. Each client must receive one realtime.message per write. Exit code 0 = pass.

import { io } from 'socket.io-client';

const FORGE_URL = process.env.FORGE_URL ?? 'http://localhost:8070';
const CLIENTS = {
  nginx: FORGE_URL,
  'api-1': process.env.API_1_URL ?? 'http://localhost:4004',
  'api-2': process.env.API_2_URL ?? 'http://127.0.0.1:4024',
};
const WRITES = Number(process.env.WRITES ?? 4);
const WAIT_MS = Number(process.env.WAIT_MS ?? 15000);
/** The DTO fields of PUT /v2/branding; the GET view also carries isStored / updatedAt, which the DTO refuses. */
const BRANDING_FIELDS = [
  'appName', 'appSubtitle', 'logoUrl', 'logoInitials', 'primaryColor', 'secondaryColor', 'faviconUrl',
  'logoSize', 'logoObjectFit', 'logoBorderRadius', 'logoContainerSize', 'logoContainerRadius',
  'logoContainerPadding', 'logoBackgroundOpacity',
];

const write = (line) => process.stdout.write(`${line}\n`);

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name}`);
  return value;
}

async function api(path, init = {}) {
  const response = await fetch(`${FORGE_URL}/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${path}: ${response.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

async function signIn() {
  const body = JSON.stringify({ email: required('FORGE_EMAIL'), password: required('FORGE_PASSWORD') });
  const session = await api('/auth/login', { method: 'POST', body });
  const tenantId = process.env.FORGE_TENANT_ID || session.user?.tenantId;
  if (!tenantId) throw new Error('Set FORGE_TENANT_ID (the signed-in user has no default plant)');
  return { token: session.access_token, tenantId };
}

/** Connects one client and resolves once the server has joined it to its rooms. */
function connect(name, url, auth) {
  return new Promise((resolve, reject) => {
    const socket = io(`${url}/realtime`, { auth, transports: ['websocket', 'polling'], reconnection: false });
    const received = [];
    const timer = setTimeout(() => reject(new Error(`${name}: no realtime.ready within 10 s`)), 10000);
    socket.on('realtime.message', (message) => received.push(message));
    socket.on('connect_error', (error) => reject(new Error(`${name}: ${error.message}`)));
    socket.on('realtime.ready', (ack) => {
      clearTimeout(timer);
      write(`${name.padEnd(6)} connected to ${url} (rooms: ${ack.rooms.map((room) => room.room).join(', ')})`);
      resolve({ name, socket, received });
    });
  });
}

async function brandingWrites(session) {
  const headers = { Authorization: `Bearer ${session.token}`, 'X-Tenant-Id': session.tenantId };
  const current = await api('/v2/branding', { headers });
  const body = Object.fromEntries(
    BRANDING_FIELDS.filter((field) => current[field] !== null && current[field] !== undefined && current[field] !== '')
      .map((field) => [field, current[field]]),
  );
  for (let index = 0; index < WRITES; index += 1) {
    await api('/v2/branding', { method: 'PUT', headers, body: JSON.stringify(body) });
  }
}

const brandingSeqs = (client) =>
  new Set(client.received.filter((message) => message.type === 'BrandingChanged').map((message) => message.seq));

async function waitForAll(clients) {
  const deadline = Date.now() + WAIT_MS;
  while (Date.now() < deadline) {
    if (clients.every((client) => brandingSeqs(client).size >= WRITES)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

async function main() {
  const session = await signIn();
  const auth = { token: session.token, tenantId: session.tenantId };
  const clients = await Promise.all(Object.entries(CLIENTS).map(([name, url]) => connect(name, url, auth)));
  await brandingWrites(session);
  await waitForAll(clients);
  const reference = [...brandingSeqs(clients[0])].sort().join(',');
  let pass = true;
  for (const client of clients) {
    const seqs = brandingSeqs(client);
    const same = [...seqs].sort().join(',') === reference;
    const ok = seqs.size >= WRITES && same;
    pass &&= ok;
    write(`${client.name.padEnd(6)} ${ok ? 'PASS' : 'FAIL'}: ${seqs.size} of ${WRITES} BrandingChanged (seq ${[...seqs].join(', ')})`);
    client.socket.close();
  }
  write(pass ? 'PASS: every client received every event' : 'FAIL: a client missed an event');
  process.exitCode = pass ? 0 : 1;
}

main().catch((error) => {
  process.stderr.write(`FAIL: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
